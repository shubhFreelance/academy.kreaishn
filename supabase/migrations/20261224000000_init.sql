-- Kreaishn Academy: initial schema.
-- Source of truth. Never edit after it is applied: every change is a new migration.
-- Money is integer paise. Seats change only through book_session / cancel_booking /
-- confirm_booking / expire_stale_bookings.

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  avatar_url  text,
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role) where role = 'admin';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Courses
-- ---------------------------------------------------------------------------

create table public.courses (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title           text not null check (length(title) between 1 and 200),
  summary         text not null default '',
  description     text not null default '',
  thumbnail_path  text,                       -- object path in the course-thumbnails bucket
  is_free         boolean not null default false,
  status          text not null default 'draft' check (status in ('draft', 'published')),
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint courses_published_has_date check (status = 'draft' or published_at is not null)
);

-- Catalog keyset pagination: order by published_at desc, id desc.
create index courses_published_idx on public.courses (published_at desc, id desc)
  where status = 'published';

create trigger courses_set_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Lessons
-- ---------------------------------------------------------------------------

create table public.lessons (
  id                uuid primary key default gen_random_uuid(),
  course_id         uuid not null references public.courses (id) on delete cascade,
  title             text not null check (length(title) between 1 and 200),
  position          integer not null check (position >= 0),
  body              text not null default '',
  video_url         text,
  duration_seconds  integer check (duration_seconds >= 0),
  is_preview        boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (course_id, position)               -- also serves as the course_id FK index
);

create trigger lessons_set_updated_at
  before update on public.lessons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Live class sessions
-- ---------------------------------------------------------------------------

create table public.class_sessions (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references public.courses (id) on delete cascade,
  title         text not null check (length(title) between 1 and 200),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  capacity      integer not null check (capacity > 0),
  seats_booked  integer not null default 0,
  price_paise   integer not null default 0 check (price_paise >= 0),
  status        text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint class_sessions_time_order check (ends_at > starts_at),
  constraint class_sessions_seats_range check (seats_booked between 0 and capacity)
);

create index class_sessions_course_starts_idx on public.class_sessions (course_id, starts_at);

create trigger class_sessions_set_updated_at
  before update on public.class_sessions
  for each row execute function public.set_updated_at();

-- Meet link lives apart from the session so only confirmed attendees can read it.
create table public.session_links (
  session_id  uuid primary key references public.class_sessions (id) on delete cascade,
  meet_url    text not null check (meet_url ~ '^https://'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger session_links_set_updated_at
  before update on public.session_links
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------

create table public.bookings (
  id                   uuid primary key default gen_random_uuid(),
  session_id           uuid not null references public.class_sessions (id) on delete cascade,
  user_id              uuid not null references public.profiles (id) on delete cascade,
  status               text not null check (status in ('pending', 'confirmed', 'cancelled', 'expired')),
  amount_paise         integer not null check (amount_paise >= 0),
  hold_expires_at      timestamptz,             -- pending (paid) bookings only
  razorpay_order_id    text unique,
  razorpay_payment_id  text,
  confirmed_at         timestamptz,
  cancelled_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint bookings_pending_has_hold check (status <> 'pending' or hold_expires_at is not null)
);

-- One live booking per user per session.
create unique index bookings_one_active_idx on public.bookings (session_id, user_id)
  where status in ('pending', 'confirmed');
create index bookings_session_idx on public.bookings (session_id, created_at, id);
create index bookings_user_idx on public.bookings (user_id, created_at desc, id desc);
create index bookings_pending_hold_idx on public.bookings (hold_expires_at) where status = 'pending';

create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Razorpay webhook events (idempotency log). Written by the service role only.
-- ---------------------------------------------------------------------------

create table public.payment_events (
  id          text primary key,                 -- Razorpay event id (x-razorpay-event-id)
  event_type  text not null,
  booking_id  uuid references public.bookings (id) on delete set null,
  outcome     text,                             -- result of confirm_booking, if called
  payload     jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index payment_events_booking_idx on public.payment_events (booking_id);
create index payment_events_created_idx on public.payment_events (created_at desc, id);

create trigger payment_events_set_updated_at
  before update on public.payment_events
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Course materials (files in the private course-materials bucket)
-- ---------------------------------------------------------------------------

create table public.course_materials (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  title       text not null check (length(title) between 1 and 200),
  file_path   text not null unique,             -- '<course_id>/<file>'
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint course_materials_path_in_course check (file_path like course_id::text || '/%')
);

create index course_materials_course_idx on public.course_materials (course_id, created_at, id);

create trigger course_materials_set_updated_at
  before update on public.course_materials
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access helpers
-- ---------------------------------------------------------------------------

-- Signed-in user has a confirmed booking for any session of the course.
create or replace function public.has_course_access(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bookings b
    join public.class_sessions s on s.id = b.session_id
    where s.course_id = p_course_id
      and b.user_id = (select auth.uid())
      and b.status = 'confirmed'
  );
$$;

-- Storage path '<course_id>/...' readable by admins, booked users, and any
-- signed-in user for a published free course.
create or replace function public.can_read_material(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_admin()) or exists (
    select 1 from public.courses c
    where c.id::text = split_part(p_path, '/', 1)
      and c.status = 'published'
      and ((c.is_free and (select auth.uid()) is not null) or public.has_course_access(c.id))
  );
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.courses          enable row level security;
alter table public.lessons          enable row level security;
alter table public.class_sessions   enable row level security;
alter table public.session_links    enable row level security;
alter table public.bookings         enable row level security;
alter table public.payment_events   enable row level security;
alter table public.course_materials enable row level security;

-- profiles: read own (admins read all); users edit name/avatar only, never role.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

-- courses: anyone reads published; admins do everything.
create policy courses_select on public.courses for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));
create policy courses_admin_insert on public.courses for insert to authenticated
  with check ((select public.is_admin()));
create policy courses_admin_update on public.courses for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy courses_admin_delete on public.courses for delete to authenticated
  using ((select public.is_admin()));

-- lessons: previews of published courses, everything in free courses, everything for booked users.
create policy lessons_select on public.lessons for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.courses c
      where c.id = lessons.course_id
        and c.status = 'published'
        and (lessons.is_preview or c.is_free or public.has_course_access(c.id))
    )
  );
create policy lessons_admin_insert on public.lessons for insert to authenticated
  with check ((select public.is_admin()));
create policy lessons_admin_update on public.lessons for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy lessons_admin_delete on public.lessons for delete to authenticated
  using ((select public.is_admin()));

-- class_sessions: readable when the course is published; seats_booked is never client-writable.
create policy class_sessions_select on public.class_sessions for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.courses c where c.id = class_sessions.course_id and c.status = 'published')
  );
create policy class_sessions_admin_insert on public.class_sessions for insert to authenticated
  with check ((select public.is_admin()));
create policy class_sessions_admin_update on public.class_sessions for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy class_sessions_admin_delete on public.class_sessions for delete to authenticated
  using ((select public.is_admin()));
revoke insert, update on public.class_sessions from anon, authenticated;
grant insert (course_id, title, starts_at, ends_at, capacity, price_paise, status)
  on public.class_sessions to authenticated;
grant update (course_id, title, starts_at, ends_at, capacity, price_paise, status)
  on public.class_sessions to authenticated;

-- session_links: confirmed attendees and admins only.
create policy session_links_select on public.session_links for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.bookings b
      where b.session_id = session_links.session_id
        and b.user_id = (select auth.uid())
        and b.status = 'confirmed'
    )
  );
create policy session_links_admin_insert on public.session_links for insert to authenticated
  with check ((select public.is_admin()));
create policy session_links_admin_update on public.session_links for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy session_links_admin_delete on public.session_links for delete to authenticated
  using ((select public.is_admin()));

-- bookings: read own (admins read all). Writes only via the RPCs / service role.
create policy bookings_select on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.bookings from anon, authenticated;

-- payment_events: admins read; service role writes.
create policy payment_events_admin_select on public.payment_events for select to authenticated
  using ((select public.is_admin()));
revoke insert, update, delete on public.payment_events from anon, authenticated;

-- course_materials: metadata visible to whoever may download the file.
create policy course_materials_select on public.course_materials for select to authenticated
  using (public.can_read_material(file_path));
create policy course_materials_admin_insert on public.course_materials for insert to authenticated
  with check ((select public.is_admin()));
create policy course_materials_admin_update on public.course_materials for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy course_materials_admin_delete on public.course_materials for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Booking functions
-- Errors are raised with stable messages the app maps to friendly text:
--   not_authenticated, session_not_bookable, already_booked, session_full,
--   forbidden, booking_not_cancellable, session_started
-- ---------------------------------------------------------------------------

-- Release seats held by unpaid bookings whose hold has run out. Returns sessions touched.
create or replace function public.expire_stale_bookings()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.bookings
    set status = 'expired'
    where status = 'pending' and hold_expires_at < now()
    returning session_id
  ), per_session as (
    select session_id, count(*)::integer as n from expired group by session_id
  )
  update public.class_sessions s
  set seats_booked = s.seats_booked - p.n
  from per_session p
  where s.id = p.session_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.book_session(p_session_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_session  public.class_sessions;
  v_expired  integer;
  v_booking  public.bookings;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Row lock serialises concurrent bookings for this session.
  select s.* into v_session
  from public.class_sessions s
  join public.courses c on c.id = s.course_id
  where s.id = p_session_id
    and s.status = 'scheduled'
    and s.starts_at > now()
    and c.status = 'published'
  for update of s;

  if not found then
    raise exception 'session_not_bookable';
  end if;

  -- Free seats from this session's lapsed holds before checking capacity
  -- (any raise below rolls this back; the cron sweeper then does it).
  with expired as (
    update public.bookings
    set status = 'expired'
    where session_id = p_session_id and status = 'pending' and hold_expires_at < now()
    returning 1
  )
  select count(*) into v_expired from expired;
  v_session.seats_booked := v_session.seats_booked - v_expired;

  if exists (
    select 1 from public.bookings
    where session_id = p_session_id and user_id = v_uid and status in ('pending', 'confirmed')
  ) then
    raise exception 'already_booked';
  end if;

  if v_session.seats_booked >= v_session.capacity then
    raise exception 'session_full';
  end if;

  update public.class_sessions
  set seats_booked = v_session.seats_booked + 1
  where id = p_session_id;

  insert into public.bookings (session_id, user_id, status, amount_paise, hold_expires_at, confirmed_at)
  values (
    p_session_id,
    v_uid,
    case when v_session.price_paise = 0 then 'confirmed' else 'pending' end,
    v_session.price_paise,
    case when v_session.price_paise = 0 then null else now() + interval '15 minutes' end,
    case when v_session.price_paise = 0 then now() else null end
  )
  returning * into v_booking;

  return v_booking;
end;
$$;

-- shortcut: cancelling a paid confirmed booking does not refund automatically; admin refunds in Razorpay.
create or replace function public.cancel_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_booking  public.bookings;
  v_starts   timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select b.* into v_booking from public.bookings b where b.id = p_booking_id for update;

  if not found or (v_booking.user_id <> v_uid and not (select public.is_admin())) then
    raise exception 'forbidden';
  end if;

  if v_booking.status not in ('pending', 'confirmed') then
    raise exception 'booking_not_cancellable';
  end if;

  select starts_at into v_starts from public.class_sessions where id = v_booking.session_id for update;
  if v_starts <= now() then
    raise exception 'session_started';
  end if;

  update public.class_sessions set seats_booked = seats_booked - 1 where id = v_booking.session_id;

  update public.bookings
  set status = 'cancelled', cancelled_at = now()
  where id = p_booking_id
  returning * into v_booking;

  return v_booking;
end;
$$;

-- Called ONLY by the Razorpay webhook (service role). Returns one of:
--   confirmed, already_confirmed, amount_mismatch, refund_required, not_found
create or replace function public.confirm_booking(
  p_order_id     text,
  p_payment_id   text,
  p_amount_paise integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking  public.bookings;
  v_session  public.class_sessions;
begin
  select * into v_booking from public.bookings where razorpay_order_id = p_order_id for update;

  if not found then
    return 'not_found';
  end if;

  if v_booking.status = 'confirmed' then
    return 'already_confirmed';
  end if;

  if p_amount_paise <> v_booking.amount_paise then
    return 'amount_mismatch';
  end if;

  if v_booking.status = 'expired' then
    -- Late payment: re-take a seat if one is still free, else the payment must be refunded.
    select * into v_session from public.class_sessions where id = v_booking.session_id for update;
    if v_session.status <> 'scheduled'
       or v_session.starts_at <= now()
       or v_session.seats_booked >= v_session.capacity
       or exists (
         select 1 from public.bookings
         where session_id = v_booking.session_id and user_id = v_booking.user_id
           and status in ('pending', 'confirmed') and id <> v_booking.id
       ) then
      return 'refund_required';
    end if;
    update public.class_sessions set seats_booked = seats_booked + 1 where id = v_session.id;
  elsif v_booking.status = 'cancelled' then
    return 'refund_required';
  end if;
  -- status 'pending' (even past its hold, until the sweeper runs) still owns its seat.

  update public.bookings
  set status = 'confirmed',
      confirmed_at = now(),
      hold_expires_at = null,
      razorpay_payment_id = p_payment_id
  where id = v_booking.id;

  return 'confirmed';
end;
$$;

revoke execute on function public.book_session(uuid) from public, anon;
revoke execute on function public.cancel_booking(uuid) from public, anon;
revoke execute on function public.confirm_booking(text, text, integer) from public, anon, authenticated;
revoke execute on function public.expire_stale_bookings() from public, anon, authenticated;
grant execute on function public.book_session(uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.confirm_booking(text, text, integer) to service_role;
grant execute on function public.expire_stale_bookings() to service_role;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('course-thumbnails', 'course-thumbnails', true, 5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('course-materials', 'course-materials', false, 52428800, null)
on conflict (id) do nothing;

create policy "course files: admin insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('course-thumbnails', 'course-materials') and (select public.is_admin()));
create policy "course files: admin update" on storage.objects for update to authenticated
  using (bucket_id in ('course-thumbnails', 'course-materials') and (select public.is_admin()));
create policy "course files: admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('course-thumbnails', 'course-materials') and (select public.is_admin()));
-- Needed to create signed URLs as the signed-in user.
create policy "course materials: entitled read" on storage.objects for select to authenticated
  using (bucket_id = 'course-materials' and public.can_read_material(name));

-- ---------------------------------------------------------------------------
-- Realtime (live "seats left") and cron (release unpaid holds every minute)
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.class_sessions;

select cron.schedule('expire-booking-holds', '* * * * *', 'select public.expire_stale_bookings()');
