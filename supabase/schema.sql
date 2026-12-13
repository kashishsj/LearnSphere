-- Run this file once in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null,
  level text not null default 'Beginner',
  description text not null,
  duration text not null default 'Self paced',
  icon text not null default '✳',
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  content_url text,
  position integer not null check (position > 0),
  created_at timestamptz not null default now(),
  unique (course_id, position)
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  enrolled_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  score integer not null check (score >= 0),
  total_questions integer not null check (total_questions > 0),
  answers jsonb not null default '[]'::jsonb,
  attempted_at timestamptz not null default now(),
  check (score <= total_questions)
);

create index if not exists lessons_course_position_idx on public.lessons(course_id, position);
create index if not exists enrollments_user_enrolled_idx on public.enrollments(user_id, enrolled_at desc);
create index if not exists lesson_progress_user_idx on public.lesson_progress(user_id);
create index if not exists quiz_attempts_user_course_idx on public.quiz_attempts(user_id, course_id, attempted_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();
drop trigger if exists courses_set_updated_at on public.courses;
create trigger courses_set_updated_at before update on public.courses
for each row execute procedure public.set_updated_at();
drop trigger if exists lesson_progress_set_updated_at on public.lesson_progress;
create trigger lesson_progress_set_updated_at before update on public.lesson_progress
for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.quiz_attempts enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Anyone can read published courses" on public.courses;
create policy "Anyone can read published courses" on public.courses for select to anon, authenticated using (published = true);
drop policy if exists "Anyone can read lessons in published courses" on public.lessons;
create policy "Anyone can read lessons in published courses" on public.lessons for select to anon, authenticated using (exists (select 1 from public.courses c where c.id = course_id and c.published = true));

drop policy if exists "Users can read own enrollments" on public.enrollments;
create policy "Users can read own enrollments" on public.enrollments for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can enroll themselves in published courses" on public.enrollments;
create policy "Users can enroll themselves in published courses" on public.enrollments for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.courses c where c.id = course_id and c.published = true)
);
drop policy if exists "Users can leave own enrollments" on public.enrollments;
create policy "Users can leave own enrollments" on public.enrollments for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users can read own lesson progress" on public.lesson_progress;
create policy "Users can read own lesson progress" on public.lesson_progress for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can track own enrolled lessons" on public.lesson_progress;
create policy "Users can track own enrolled lessons" on public.lesson_progress for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (
    select 1 from public.lessons l join public.enrollments e on e.course_id = l.course_id
    where l.id = lesson_id and e.user_id = (select auth.uid())
  )
);
drop policy if exists "Users can update own lesson progress" on public.lesson_progress;
create policy "Users can update own lesson progress" on public.lesson_progress for update to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id and exists (
    select 1 from public.lessons l join public.enrollments e on e.course_id = l.course_id
    where l.id = lesson_progress.lesson_id and e.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can read own quiz attempts" on public.quiz_attempts;
create policy "Users can read own quiz attempts" on public.quiz_attempts for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can create own quiz attempts" on public.quiz_attempts;
create policy "Users can create own quiz attempts" on public.quiz_attempts for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.enrollments e where e.course_id = quiz_attempts.course_id and e.user_id = (select auth.uid()))
);

-- SQL-created tables need explicit API grants in addition to RLS policies.
grant select on public.courses, public.lessons to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.enrollments to authenticated;
grant select, insert, update on public.lesson_progress to authenticated;
grant select, insert on public.quiz_attempts to authenticated;

insert into public.courses (slug, title, category, level, description, duration, icon) values
  ('web-development', 'Web Development', 'Technology', 'Beginner', 'Build your first website and understand the foundations of the modern web.', '6 weeks', '⌘'),
  ('ui-ux-design', 'UI/UX Design', 'Creative skills', 'Beginner', 'Learn how thoughtful design turns everyday problems into useful experiences.', '4 weeks', '◈'),
  ('data-analytics', 'Data Analytics', 'Technology', 'Intermediate', 'Find the story in data and turn observations into confident decisions.', '8 weeks', '▥'),
  ('creative-writing', 'Creative Writing', 'Creative skills', 'All levels', 'Build a writing habit, find your voice and bring the ideas in your head to life.', '3 weeks', '✎'),
  ('digital-marketing', 'Digital Marketing', 'Business', 'Beginner', 'Understand how to reach the right people and grow an online presence.', '5 weeks', '↗'),
  ('mindful-productivity', 'Mindful Productivity', 'Personal growth', 'All levels', 'Make space for focused work, meaningful breaks and a more sustainable routine.', '2 weeks', '✳')
on conflict (slug) do update set title = excluded.title, category = excluded.category, level = excluded.level,
  description = excluded.description, duration = excluded.duration, icon = excluded.icon, published = true;

-- Content management remains service-role/admin-only. Never place a service role key in the browser.
