-- Local dev seed: 1 free course with lessons, 1 paid course with 2 upcoming sessions.
-- The free course also has a free 1-seat session for the "Session full" e2e flow.
insert into public.courses (id, slug, title, summary, description, is_free, status, published_at) values
  ('c0000000-0000-0000-0000-000000000001', 'ai-foundations', 'AI Foundations',
   'Understand how modern AI works, from prompts to agents.',
   'A free, self-paced course covering LLM basics, prompting, and building your first AI tool.',
   true, 'published', now() - interval '2 days'),
  ('c0000000-0000-0000-0000-000000000002', 'build-ai-agents-live', 'Build AI Agents Live',
   'Live cohort: ship a working AI agent in two sessions.',
   'Hands-on live classes where you design, build and deploy an AI agent with an instructor.',
   false, 'published', now() - interval '1 day');

insert into public.lessons (course_id, title, position, body, video_url, duration_seconds, is_preview) values
  ('c0000000-0000-0000-0000-000000000001', 'What is an LLM?', 0, 'Tokens, context windows and why models hallucinate.', 'https://www.youtube.com/embed/zjkBMFhNj_g', 600, true),
  ('c0000000-0000-0000-0000-000000000001', 'Prompting that works', 1, 'Clear instructions, examples and structure.', null, 720, false),
  ('c0000000-0000-0000-0000-000000000001', 'Your first AI tool', 2, 'Call a model from a tiny web app.', null, 900, false),
  ('c0000000-0000-0000-0000-000000000002', 'Course overview', 0, 'What you will build across the live sessions.', null, 300, true),
  ('c0000000-0000-0000-0000-000000000002', 'Agent architecture notes', 1, 'Tools, memory and evaluation.', null, 1200, false);

insert into public.class_sessions (id, course_id, title, starts_at, ends_at, capacity, price_paise) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'Session 1: Design your agent',
   date_trunc('hour', now()) + interval '7 days', date_trunc('hour', now()) + interval '7 days 2 hours', 20, 99900),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'Session 2: 1:1 build review',
   date_trunc('hour', now()) + interval '14 days', date_trunc('hour', now()) + interval '14 days 1 hour', 1, 199900),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Free live Q&A',
   date_trunc('hour', now()) + interval '3 days', date_trunc('hour', now()) + interval '3 days 1 hour', 1, 0);

insert into public.session_links (session_id, meet_url) values
  ('d0000000-0000-0000-0000-000000000001', 'https://meet.google.com/abc-defg-hij'),
  ('d0000000-0000-0000-0000-000000000002', 'https://meet.google.com/klm-nopq-rst'),
  ('d0000000-0000-0000-0000-000000000003', 'https://meet.google.com/uvw-xyza-bcd');
