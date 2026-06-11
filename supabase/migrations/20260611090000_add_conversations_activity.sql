begin;

alter table public.phrases
add column if not exists conversation_points integer not null default 0;

alter table public.phrases drop constraint if exists phrases_conversation_points_ck;
alter table public.phrases add constraint phrases_conversation_points_ck
check (conversation_points >= 0);

create table if not exists public.conversation_phrase_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  phrase_id uuid not null references public.phrases(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  week_start_date date not null,
  points_awarded integer not null check (points_awarded >= 0),
  created_at timestamptz not null default now()
);

create index if not exists conversation_phrase_logs_user_week_idx
on public.conversation_phrase_logs (user_id, week_start_date, created_at desc);

create index if not exists conversation_phrase_logs_phrase_idx
on public.conversation_phrase_logs (phrase_id);

alter table public.conversation_phrase_logs enable row level security;

drop policy if exists "conversation logs own read" on public.conversation_phrase_logs;
create policy "conversation logs own read"
on public.conversation_phrase_logs for select
using (auth.uid() = user_id);

drop policy if exists "conversation logs own insert" on public.conversation_phrase_logs;
create policy "conversation logs own insert"
on public.conversation_phrase_logs for insert
with check (auth.uid() = user_id);

drop policy if exists "conversation logs admin read" on public.conversation_phrase_logs;
create policy "conversation logs admin read"
on public.conversation_phrase_logs for select
using (public.is_admin(auth.uid()));

commit;
