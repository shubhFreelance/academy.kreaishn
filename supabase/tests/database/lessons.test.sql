begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.courses (id, slug, title, is_free, status, published_at) values
  ('30000000-0000-0000-0000-000000000001', 'lc-paid',  'Paid',  false, 'published', now()),
  ('30000000-0000-0000-0000-000000000002', 'lc-draft', 'Draft', false, 'draft', null);
insert into public.lessons (course_id, title, position, is_preview) values
  ('30000000-0000-0000-0000-000000000001', 'A', 0, true),
  ('30000000-0000-0000-0000-000000000001', 'B', 1, false),
  ('30000000-0000-0000-0000-000000000001', 'C', 2, false),
  ('30000000-0000-0000-0000-000000000002', 'D', 0, true);

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is(public.course_lesson_count('30000000-0000-0000-0000-000000000001'), 3,
  'anon gets the total lesson count of a published course');
select is((select count(*) from public.lessons where course_id = '30000000-0000-0000-0000-000000000001'), 1::bigint,
  'while RLS still only returns the preview lesson');
select is(public.course_lesson_count('30000000-0000-0000-0000-000000000002'), 0,
  'draft courses reveal nothing');
select is(public.course_lesson_count('00000000-0000-0000-0000-000000000000'), 0, 'unknown courses return 0');
reset role;

select ok(
  not exists (
    select 1 from information_schema.routines
    where routine_schema = 'public' and routine_name = 'course_lesson_count' and data_type <> 'integer'),
  'course_lesson_count returns only an integer (no titles or content)');

select * from finish();
rollback;
