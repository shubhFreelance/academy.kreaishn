begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres: bypasses RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.dev',  '{"full_name":"Ada Admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'alice@test.dev',  '{"name":"Alice"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@test.dev',    '{}'),
  ('00000000-0000-0000-0000-0000000000b3', 'carol@test.dev',  '{}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

insert into public.courses (id, slug, title, is_free, status, published_at) values
  ('10000000-0000-0000-0000-000000000001', 'free-course',  'Free', true,  'published', now()),
  ('10000000-0000-0000-0000-000000000002', 'paid-course',  'Paid', false, 'published', now()),
  ('10000000-0000-0000-0000-000000000003', 'draft-course', 'Draft', true, 'draft', null);

insert into public.lessons (course_id, title, position, is_preview) values
  ('10000000-0000-0000-0000-000000000001', 'F1', 0, false),
  ('10000000-0000-0000-0000-000000000001', 'F2', 1, false),
  ('10000000-0000-0000-0000-000000000002', 'P1 preview', 0, true),
  ('10000000-0000-0000-0000-000000000002', 'P2 locked', 1, false),
  ('10000000-0000-0000-0000-000000000003', 'D1', 0, true);

insert into public.class_sessions (id, course_id, title, starts_at, ends_at, capacity, price_paise) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Free one-seat',
    now() + interval '2 days', now() + interval '2 days 1 hour', 1, 0),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Paid',
    now() + interval '3 days', now() + interval '3 days 1 hour', 1, 49900),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Draft session',
    now() + interval '3 days', now() + interval '3 days 1 hour', 5, 0),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'Past',
    now() - interval '1 day', now() - interval '23 hours', 5, 0);

insert into public.session_links (session_id, meet_url) values
  ('20000000-0000-0000-0000-000000000001', 'https://meet.example/free'),
  ('20000000-0000-0000-0000-000000000002', 'https://meet.example/paid');

insert into public.course_materials (course_id, title, file_path) values
  ('10000000-0000-0000-0000-000000000002', 'Slides', '10000000-0000-0000-0000-000000000002/slides.pdf');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create function pg_temp.anon() returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
$$;

-- ---------------------------------------------------------------------------
-- Schema hygiene
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity),
  0::bigint, 'RLS is enabled on every public table');

select is(
  (select count(*) from pg_constraint c
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace
     and not exists (
       select 1 from pg_index i
       where i.indrelid = c.conrelid and (i.indkey::int2[])[0] = c.conkey[1])),
  0::bigint, 'every foreign key has a leading index');

select is(
  (select count(*) from information_schema.columns
   where table_schema = 'public' and column_name in ('created_at', 'updated_at')),
  (select count(*) * 2 from pg_tables where schemaname = 'public'),
  'every table has created_at and updated_at');

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'),
  'Alice', 'signup creates a profile with the name from metadata');
select is((select role from public.profiles where id = '00000000-0000-0000-0000-0000000000b2'),
  'student', 'new users are students');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*) from public.profiles), 1::bigint, 'a student sees only their own profile');
select throws_ok($$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'a student cannot change their role');
select lives_ok($$ update public.profiles set full_name = 'Alice B' where id = '00000000-0000-0000-0000-0000000000b1' $$,
  'a student can rename themselves');
reset role;

-- ---------------------------------------------------------------------------
-- Catalog / lessons visibility
-- ---------------------------------------------------------------------------
select pg_temp.anon();
select is((select count(*) from public.courses where id::text like '10000000-%'), 2::bigint, 'anon sees only published courses');
select is((select count(*) from public.lessons where course_id = '10000000-0000-0000-0000-000000000002'),
  1::bigint, 'anon sees only the preview lesson of a paid course');
select is((select count(*) from public.lessons where course_id = '10000000-0000-0000-0000-000000000001'),
  2::bigint, 'anon sees every lesson of a free course');
select is((select count(*) from public.lessons where course_id = '10000000-0000-0000-0000-000000000003'),
  0::bigint, 'anon sees no lessons of a draft course');
select is((select count(*) from public.class_sessions where course_id = '10000000-0000-0000-0000-000000000003'),
  0::bigint, 'anon sees no sessions of a draft course');
select is((select count(*) from public.session_links), 0::bigint, 'anon sees no meet links');
select throws_ok($$ select public.book_session('20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'anon cannot call book_session');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.courses where id::text like '10000000-%'), 3::bigint, 'admin sees drafts too');
reset role;

-- Non-admin writes
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select throws_ok($$ insert into public.courses (slug, title) values ('hack', 'Hack') $$,
  '42501', null, 'a student cannot create courses');
select is_empty($$ update public.lessons set title = 'x' returning id $$, 'a student cannot edit lessons');
select throws_ok($$ update public.class_sessions set seats_booked = 0 $$,
  '42501', null, 'a student cannot touch seats_booked');
select throws_ok($$ insert into public.bookings (session_id, user_id, status, amount_paise)
  values ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'confirmed', 0) $$,
  '42501', null, 'a student cannot insert bookings directly');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select throws_ok($$ update public.class_sessions set seats_booked = 0 $$,
  '42501', null, 'even an admin cannot set seats_booked directly');
select lives_ok($$ update public.class_sessions set title = 'Free one-seat' where id = '20000000-0000-0000-0000-000000000001' $$,
  'an admin can edit sessions');
reset role;

-- ---------------------------------------------------------------------------
-- Free booking
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select status from public.book_session('20000000-0000-0000-0000-000000000001')),
  'confirmed', 'a free session books straight to confirmed');
select throws_ok($$ select public.book_session('20000000-0000-0000-0000-000000000001') $$,
  'P0001', 'already_booked', 'the same user cannot book twice');
select is((select meet_url from public.session_links where session_id = '20000000-0000-0000-0000-000000000001'),
  'https://meet.example/free', 'a confirmed attendee sees the meet link');
select throws_ok($$ select public.book_session('20000000-0000-0000-0000-000000000003') $$,
  'P0001', 'session_not_bookable', 'sessions of draft courses are not bookable');
select throws_ok($$ select public.book_session('20000000-0000-0000-0000-000000000004') $$,
  'P0001', 'session_not_bookable', 'past sessions are not bookable');
reset role;

select is((select seats_booked from public.class_sessions where id = '20000000-0000-0000-0000-000000000001'),
  1, 'booking takes a seat');

select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
select throws_ok($$ select public.book_session('20000000-0000-0000-0000-000000000001') $$,
  'P0001', 'session_full', 'a second user gets session_full');
select is((select count(*) from public.bookings), 0::bigint, 'a student cannot see other users bookings');
select is((select count(*) from public.session_links), 0::bigint, 'a non-attendee sees no meet links');
select throws_ok($$ select public.cancel_booking((select id from public.bookings limit 1)) $$,
  'P0001', 'forbidden', 'cancelling an unknown/other booking is forbidden');
reset role;

select set_config('test.alice_booking', (select id::text from public.bookings
  where user_id = '00000000-0000-0000-0000-0000000000b1' and session_id = '20000000-0000-0000-0000-000000000001'), true);
select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
select throws_ok(
  format('select public.cancel_booking(%L)', current_setting('test.alice_booking')),
  'P0001', 'forbidden', 'a student cannot cancel someone else''s booking');
reset role;

-- ---------------------------------------------------------------------------
-- Cancel
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is(
  (select status from public.cancel_booking((select id from public.bookings
    where session_id = '20000000-0000-0000-0000-000000000001' and status = 'confirmed'))),
  'cancelled', 'the owner can cancel');
reset role;
select is((select seats_booked from public.class_sessions where id = '20000000-0000-0000-0000-000000000001'),
  0, 'cancelling frees the seat');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select throws_ok(
  format('select public.cancel_booking(%L)', (select id from public.bookings
    where session_id = '20000000-0000-0000-0000-000000000001' and status = 'cancelled')),
  'P0001', 'booking_not_cancellable', 'a cancelled booking cannot be cancelled again');
select is((select status from public.book_session('20000000-0000-0000-0000-000000000001')),
  'confirmed', 'a user can rebook after cancelling');
reset role;

-- ---------------------------------------------------------------------------
-- Paid booking + confirm_booking
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
select results_eq(
  $$ select status, amount_paise, hold_expires_at is not null
     from public.book_session('20000000-0000-0000-0000-000000000002') $$,
  $$ values ('pending'::text, 49900, true) $$,
  'a paid session books to pending with amount and a hold');
select is((select count(*) from public.session_links), 0::bigint, 'a pending booking does not reveal the meet link');
select is((select count(*) from public.course_materials), 0::bigint, 'a pending booking does not unlock materials');
select throws_ok($$ select public.confirm_booking('order_1', 'pay_1', 49900) $$,
  '42501', null, 'students cannot call confirm_booking');
reset role;

-- Webhook stores the order id with the service role.
update public.bookings set razorpay_order_id = 'order_1'
where session_id = '20000000-0000-0000-0000-000000000002' and user_id = '00000000-0000-0000-0000-0000000000b2';

set local role service_role;
select is(public.confirm_booking('order_unknown', 'pay_x', 49900), 'not_found', 'unknown order -> not_found');
select is(public.confirm_booking('order_1', 'pay_1', 100), 'amount_mismatch', 'wrong amount -> amount_mismatch');
select is((select status from public.bookings where razorpay_order_id = 'order_1'), 'pending',
  'amount mismatch leaves the booking pending');
select is(public.confirm_booking('order_1', 'pay_1', 49900), 'confirmed', 'right amount -> confirmed');
select is(public.confirm_booking('order_1', 'pay_1', 49900), 'already_confirmed', 'a replay is idempotent');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
select is((select count(*) from public.lessons where course_id = '10000000-0000-0000-0000-000000000002'),
  2::bigint, 'a booked user sees every lesson of the paid course');
select is((select count(*) from public.course_materials), 1::bigint, 'a booked user sees course materials');
select ok(public.can_read_material('10000000-0000-0000-0000-000000000002/slides.pdf'),
  'a booked user may read material files');
select is((select count(*) from public.payment_events), 0::bigint, 'students cannot read payment events');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b3');
select ok(not public.can_read_material('10000000-0000-0000-0000-000000000002/slides.pdf'),
  'an unbooked user may not read material files');
reset role;

-- ---------------------------------------------------------------------------
-- Hold expiry and late payments
-- ---------------------------------------------------------------------------
-- Free the paid seat, then Carol takes a hold that lapses.
update public.bookings set status = 'cancelled' where razorpay_order_id = 'order_1';
update public.class_sessions set seats_booked = 0 where id = '20000000-0000-0000-0000-000000000002';

select pg_temp.login('00000000-0000-0000-0000-0000000000b3');
select is((select status from public.book_session('20000000-0000-0000-0000-000000000002')), 'pending', 'carol holds the seat');
reset role;
update public.bookings set razorpay_order_id = 'order_2', hold_expires_at = now() - interval '1 minute'
where user_id = '00000000-0000-0000-0000-0000000000b3';

select is(public.expire_stale_bookings(), 1, 'the sweeper expires the lapsed hold');
select is((select status from public.bookings where razorpay_order_id = 'order_2'), 'expired', 'booking is expired');
select is((select seats_booked from public.class_sessions where id = '20000000-0000-0000-0000-000000000002'),
  0, 'expiry frees the seat');

set local role service_role;
select is(public.confirm_booking('order_2', 'pay_2', 49900), 'confirmed', 'late payment re-takes a free seat');
reset role;
select is((select seats_booked from public.class_sessions where id = '20000000-0000-0000-0000-000000000002'),
  1, 'late confirmation takes the seat again');

-- Now the seat is taken: a second lapsed booking paying late must be refunded.
insert into public.bookings (session_id, user_id, status, amount_paise, razorpay_order_id)
values ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 'expired', 49900, 'order_3');
set local role service_role;
select is(public.confirm_booking('order_3', 'pay_3', 49900), 'refund_required', 'late payment with no seat -> refund_required');
reset role;
select is((select status from public.bookings where razorpay_order_id = 'order_3'), 'expired',
  'refund_required leaves the booking unconfirmed');

-- book_session itself releases lapsed holds before checking capacity.
update public.bookings set status = 'pending', hold_expires_at = now() - interval '1 minute'
where razorpay_order_id = 'order_2';
select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
select is((select status from public.book_session('20000000-0000-0000-0000-000000000002')), 'pending',
  'book_session reclaims a lapsed hold');
reset role;
select is((select seats_booked from public.class_sessions where id = '20000000-0000-0000-0000-000000000002'),
  1, 'seat count stays consistent after reclaiming');

-- ---------------------------------------------------------------------------
-- Storage, realtime, cron
-- ---------------------------------------------------------------------------
select results_eq($$ select id, public from storage.buckets where id like 'course-%' order by id $$,
  $$ values ('course-materials'::text, false), ('course-thumbnails'::text, true) $$,
  'thumbnails bucket is public, materials bucket is private');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'class_sessions'),
  'class_sessions is in the realtime publication');
select ok(exists (select 1 from cron.job where jobname = 'expire-booking-holds'), 'hold sweeper is scheduled');

select * from finish();
rollback;
