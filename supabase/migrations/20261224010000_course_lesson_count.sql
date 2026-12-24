-- Total lessons in a published course, so the course page can say how many lessons
-- booking unlocks. Returns a number only: titles and content stay behind lessons RLS.
create or replace function public.course_lesson_count(p_course_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.course_id = p_course_id and c.status = 'published';
$$;

revoke execute on function public.course_lesson_count(uuid) from public;
grant execute on function public.course_lesson_count(uuid) to anon, authenticated;
