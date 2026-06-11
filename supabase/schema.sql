-- Enable UUID generation helper
create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  real_name text,
  last_name text,
  nickname text,
  selected_course text not null default 'EC1',
  native_language text check (native_language in ('en', 'es', 'pt', 'sw', 'chk', 'zh')),
  is_admin boolean not null default false,
  is_volunteer boolean not null default false,
  ordinals_perfect_streak integer not null default 0,
  has_ordinals_medal boolean not null default false,
  ordinals_medal_awarded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public."user" (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  password_hash text,
  display_name text,
  created_at timestamptz not null default now()
);

create unique index if not exists user_email_unique_idx
on public."user" (lower(email));

insert into public."user" (id, email, password_hash, display_name)
select
  au.id,
  au.email,
  null,
  coalesce(p.display_name, au.raw_user_meta_data->>'display_name')
from auth.users au
left join public.profiles p on p.id = au.id
where au.email is not null
on conflict (id) do update
set
  email = excluded.email,
  display_name = coalesce(excluded.display_name, public."user".display_name);

alter table public.profiles add column if not exists real_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists nickname text;
alter table public.profiles add column if not exists selected_course text;
alter table public.profiles add column if not exists is_volunteer boolean not null default false;
alter table public.profiles add column if not exists ordinals_perfect_streak integer not null default 0;
alter table public.profiles add column if not exists has_ordinals_medal boolean not null default false;
alter table public.profiles add column if not exists ordinals_medal_awarded_at timestamptz;
update public.profiles set selected_course = 'EC1' where selected_course is null or trim(selected_course) = '';
alter table public.profiles alter column selected_course set default 'EC1';
alter table public.profiles alter column selected_course set not null;

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course text not null default 'EC1',
  level integer not null default 1,
  unit integer not null default 1,
  lesson_number integer not null default 1,
  sequence_number integer not null default 1,
  sort_order integer not null default 1,
  title_en text not null,
  title_es text not null,
  title_pt text not null,
  description_en text,
  description_es text,
  description_pt text,
  created_at timestamptz not null default now()
);

alter table public.lessons add column if not exists course text;
alter table public.lessons add column if not exists level integer not null default 1;
alter table public.lessons add column if not exists unit integer not null default 1;
alter table public.lessons add column if not exists lesson_number integer not null default 1;
alter table public.lessons add column if not exists sequence_number integer not null default 1;
update public.lessons
set course = coalesce(nullif(trim(course), ''), 'EC' || level::text);
alter table public.lessons alter column course set default 'EC1';
alter table public.lessons alter column course set not null;

with ordered as (
  select
    id,
    row_number() over (
      partition by course
      order by unit asc, lesson_number asc, created_at asc
    ) as seq
  from public.lessons
)
update public.lessons l
set sequence_number = ordered.seq
from ordered
where l.id = ordered.id;

drop index if exists lessons_level_unit_lesson_number_idx;
drop index if exists lessons_level_sequence_number_idx;
create unique index if not exists lessons_course_unit_lesson_number_idx
on public.lessons(course, unit, lesson_number);
create unique index if not exists lessons_course_sequence_number_idx
on public.lessons(course, sequence_number);

create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  source_row_id integer,
  item_type text not null default 'word',
  english_text text not null,
  english_sentence text,
  spanish_text text not null,
  portuguese_text text not null,
  spanish_transliteration text,
  portuguese_transliteration text,
  ipa text,
  part_of_speech text,
  definition text,
  image_url text,
  audio_url text,
  difficulty_level integer not null default 1,
  created_at timestamptz not null default now()
);

alter table public.vocabulary add column if not exists source_row_id integer;
alter table public.vocabulary add column if not exists item_type text not null default 'word';
alter table public.vocabulary add column if not exists spanish_transliteration text;
alter table public.vocabulary add column if not exists portuguese_transliteration text;
alter table public.vocabulary add column if not exists ipa text;
alter table public.vocabulary add column if not exists part_of_speech text;
alter table public.vocabulary add column if not exists definition text;

create table if not exists public.words (
  id uuid primary key default gen_random_uuid(),
  course text not null,
  lesson integer not null check (lesson >= 1),
  sort_order integer,
  eng text not null,
  spa text not null,
  por text not null,
  swa text not null default '',
  chk text not null default '',
  zhs text not null default '',
  spa_transliteration text,
  por_transliteration text,
  ipa text,
  part_of_speech text,
  definition text,
  image text,
  eng_audio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.words add column if not exists swa text not null default '';
alter table public.words add column if not exists chk text not null default '';
alter table public.words add column if not exists zhs text not null default '';

create index if not exists words_course_lesson_idx on public.words (course, lesson);
create index if not exists words_course_lesson_sort_order_idx on public.words (course, lesson, sort_order);
create unique index if not exists words_course_lesson_eng_spa_por_unique_idx
on public.words (course, lesson, eng, spa, por);

create table if not exists public.phrases (
  id uuid primary key default gen_random_uuid(),
  course text not null,
  lesson integer not null check (lesson >= 1),
  eng text not null,
  spa text not null,
  por text not null,
  swa text not null default '',
  chk text not null default '',
  zhs text not null default '',
  eng_audio text,
  pattern_slot smallint,
  kind text,
  template_en text,
  template_es text,
  template_pt text,
  conversation_points integer not null default 0,
  swap_groups jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists phrases_course_lesson_idx on public.phrases (course, lesson);
create unique index if not exists phrases_course_lesson_eng_spa_por_unique_idx
on public.phrases (course, lesson, eng, spa, por);
create unique index if not exists phrases_course_lesson_pattern_kind_unique_idx
on public.phrases (course, lesson, pattern_slot, kind);
create index if not exists phrases_conversation_lookup_idx
on public.phrases (course, lesson, pattern_slot, kind, updated_at desc);
alter table public.phrases drop constraint if exists phrases_pattern_slot_ck;
alter table public.phrases add constraint phrases_pattern_slot_ck
check (pattern_slot is null or pattern_slot in (1, 2));
alter table public.phrases drop constraint if exists phrases_kind_ck;
alter table public.phrases add constraint phrases_kind_ck
check (kind is null or kind in ('question', 'answer'));
alter table public.phrases drop constraint if exists phrases_swap_groups_is_array_ck;
alter table public.phrases add constraint phrases_swap_groups_is_array_ck
check (jsonb_typeof(swap_groups) = 'array');

alter table public.phrases add column if not exists swa text not null default '';
alter table public.phrases add column if not exists chk text not null default '';
alter table public.phrases add column if not exists zhs text not null default '';
alter table public.phrases add column if not exists conversation_points integer not null default 0;
alter table public.phrases drop constraint if exists phrases_conversation_points_ck;
alter table public.phrases add constraint phrases_conversation_points_ck
check (conversation_points >= 0);

create table if not exists public.lesson_patterns (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade unique,
  english_image_url text,
  spanish_image_url text,
  portuguese_image_url text,
  en_pattern_1_question_image_url text,
  en_pattern_1_answer_image_url text,
  en_pattern_2_question_image_url text,
  en_pattern_2_answer_image_url text,
  es_pattern_1_question_image_url text,
  es_pattern_1_answer_image_url text,
  es_pattern_2_question_image_url text,
  es_pattern_2_answer_image_url text,
  pt_pattern_1_question_image_url text,
  pt_pattern_1_answer_image_url text,
  pt_pattern_2_question_image_url text,
  pt_pattern_2_answer_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.lesson_patterns add column if not exists en_pattern_1_question_image_url text;
alter table public.lesson_patterns add column if not exists en_pattern_1_answer_image_url text;
alter table public.lesson_patterns add column if not exists en_pattern_2_question_image_url text;
alter table public.lesson_patterns add column if not exists en_pattern_2_answer_image_url text;
alter table public.lesson_patterns add column if not exists es_pattern_1_question_image_url text;
alter table public.lesson_patterns add column if not exists es_pattern_1_answer_image_url text;
alter table public.lesson_patterns add column if not exists es_pattern_2_question_image_url text;
alter table public.lesson_patterns add column if not exists es_pattern_2_answer_image_url text;
alter table public.lesson_patterns add column if not exists pt_pattern_1_question_image_url text;
alter table public.lesson_patterns add column if not exists pt_pattern_1_answer_image_url text;
alter table public.lesson_patterns add column if not exists pt_pattern_2_question_image_url text;
alter table public.lesson_patterns add column if not exists pt_pattern_2_answer_image_url text;

create table if not exists public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  confidence integer not null default 0,
  mastered boolean not null default false,
  last_seen_at timestamptz not null default now(),
  unique (user_id, vocab_id)
);

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game_type text not null,
  score integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_flashcard_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  streak_count integer not null default 0,
  review_count integer not null default 0,
  mastered boolean not null default false,
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, vocab_id)
);

create table if not exists public.lesson_confidence_polls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  confidence integer not null check (confidence between 0 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

alter table public.lesson_confidence_polls add column if not exists updated_at timestamptz not null default now();
create index if not exists lesson_confidence_polls_user_id_idx on public.lesson_confidence_polls (user_id);
create index if not exists lesson_confidence_polls_lesson_id_idx on public.lesson_confidence_polls (lesson_id);

create table if not exists public.priority_section_polls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  section_key text not null,
  rank_order integer not null check (rank_order >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, section_key)
);

create index if not exists priority_section_polls_user_id_idx on public.priority_section_polls (user_id);
create index if not exists priority_section_polls_rank_order_idx on public.priority_section_polls (rank_order);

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

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, selected_course)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'course'), ''), 'EC1')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.prevent_profile_admin_flag_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.is_admin is distinct from old.is_admin
    or new.is_volunteer is distinct from old.is_volunteer
  ) and not public.is_admin(auth.uid()) then
    raise exception 'Only admins can change admin-managed profile access';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_profile_admin_flag_change on public.profiles;
create trigger prevent_profile_admin_flag_change
before update on public.profiles
for each row execute function public.prevent_profile_admin_flag_change();

create or replace function public.record_ordinals_round(
  p_was_perfect boolean
)
returns public.profiles
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_next_streak integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.profiles (id, selected_course)
  values (v_user_id, 'EC1')
  on conflict (id) do nothing;

  select *
  into v_profile
  from public.profiles
  where id = v_user_id
  for update;

  if p_was_perfect then
    v_next_streak := coalesce(v_profile.ordinals_perfect_streak, 0) + 1;
  else
    v_next_streak := 0;
  end if;

  update public.profiles
  set ordinals_perfect_streak = v_next_streak,
      has_ordinals_medal = has_ordinals_medal or v_next_streak >= 5,
      ordinals_medal_awarded_at = case
        when ordinals_medal_awarded_at is not null then ordinals_medal_awarded_at
        when has_ordinals_medal or v_next_streak < 5 then ordinals_medal_awarded_at
        else now()
      end
  where id = v_user_id
  returning * into v_profile;

  return v_profile;
end;
$$;

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = uid), false);
$$;

create or replace function public.is_volunteer(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_volunteer from public.profiles where id = uid), false);
$$;

alter table public.profiles enable row level security;
alter table public.lessons enable row level security;
alter table public.vocabulary enable row level security;
alter table public.words enable row level security;
alter table public.phrases enable row level security;
alter table public.lesson_patterns enable row level security;
alter table public.user_progress enable row level security;
alter table public.game_scores enable row level security;
alter table public.user_flashcard_progress enable row level security;
alter table public.lesson_confidence_polls enable row level security;
alter table public.priority_section_polls enable row level security;
alter table public.conversation_phrase_logs enable row level security;

-- Read access for everyone (open content)
drop policy if exists "lessons readable by all" on public.lessons;
create policy "lessons readable by all"
on public.lessons for select
using (true);

drop policy if exists "vocabulary readable by all" on public.vocabulary;
create policy "vocabulary readable by all"
on public.vocabulary for select
using (true);

drop policy if exists "words readable by all" on public.words;
create policy "words readable by all"
on public.words for select
using (true);

drop policy if exists "phrases readable by all" on public.phrases;
create policy "phrases readable by all"
on public.phrases for select
using (true);

drop policy if exists "lesson patterns readable by all" on public.lesson_patterns;
create policy "lesson patterns readable by all"
on public.lesson_patterns for select
using (true);

-- Profile ownership
 drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own"
on public.profiles for select
using (auth.uid() = id);

drop policy if exists "profiles admin read" on public.profiles;
create policy "profiles admin read"
on public.profiles for select
using (public.is_admin(auth.uid()));

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update"
on public.profiles for update
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- Progress ownership
 drop policy if exists "progress own read" on public.user_progress;
create policy "progress own read"
on public.user_progress for select
using (auth.uid() = user_id);

drop policy if exists "progress own upsert" on public.user_progress;
create policy "progress own upsert"
on public.user_progress for insert
with check (auth.uid() = user_id);

drop policy if exists "progress own update" on public.user_progress;
create policy "progress own update"
on public.user_progress for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Scores ownership
 drop policy if exists "scores own read" on public.game_scores;
create policy "scores own read"
on public.game_scores for select
using (auth.uid() = user_id);

drop policy if exists "scores own insert" on public.game_scores;
create policy "scores own insert"
on public.game_scores for insert
with check (auth.uid() = user_id);

drop policy if exists "flashcards own read" on public.user_flashcard_progress;
create policy "flashcards own read"
on public.user_flashcard_progress for select
using (auth.uid() = user_id);

drop policy if exists "flashcards admin read" on public.user_flashcard_progress;
create policy "flashcards admin read"
on public.user_flashcard_progress for select
using (public.is_admin(auth.uid()));

drop policy if exists "flashcards own insert" on public.user_flashcard_progress;
create policy "flashcards own insert"
on public.user_flashcard_progress for insert
with check (auth.uid() = user_id);

drop policy if exists "flashcards own update" on public.user_flashcard_progress;
create policy "flashcards own update"
on public.user_flashcard_progress for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "lesson confidence own read" on public.lesson_confidence_polls;
create policy "lesson confidence own read"
on public.lesson_confidence_polls for select
using (auth.uid() = user_id);

drop policy if exists "lesson confidence own insert" on public.lesson_confidence_polls;
create policy "lesson confidence own insert"
on public.lesson_confidence_polls for insert
with check (auth.uid() = user_id);

drop policy if exists "lesson confidence own update" on public.lesson_confidence_polls;
create policy "lesson confidence own update"
on public.lesson_confidence_polls for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "lesson confidence admin read" on public.lesson_confidence_polls;
create policy "lesson confidence admin read"
on public.lesson_confidence_polls for select
using (public.is_admin(auth.uid()));

drop policy if exists "priority poll own read" on public.priority_section_polls;
create policy "priority poll own read"
on public.priority_section_polls for select
using (auth.uid() = user_id);

drop policy if exists "priority poll own insert" on public.priority_section_polls;
create policy "priority poll own insert"
on public.priority_section_polls for insert
with check (auth.uid() = user_id);

drop policy if exists "priority poll own update" on public.priority_section_polls;
create policy "priority poll own update"
on public.priority_section_polls for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "priority poll admin read" on public.priority_section_polls;
create policy "priority poll admin read"
on public.priority_section_polls for select
using (public.is_admin(auth.uid()));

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

-- Admin write access
 drop policy if exists "lessons admin write" on public.lessons;
create policy "lessons admin write"
on public.lessons for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "vocabulary admin write" on public.vocabulary;
create policy "vocabulary admin write"
on public.vocabulary for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "words admin write" on public.words;
create policy "words admin write"
on public.words for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "phrases admin write" on public.phrases;
create policy "phrases admin write"
on public.phrases for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "lesson patterns admin write" on public.lesson_patterns;
create policy "lesson patterns admin write"
on public.lesson_patterns for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- Storage bucket for vocab media
insert into storage.buckets (id, name, public)
values ('vocab', 'vocab', true)
on conflict (id) do nothing;

drop policy if exists "vocab public read" on storage.objects;
create policy "vocab public read"
on storage.objects for select
using (bucket_id = 'vocab');

drop policy if exists "vocab admin insert" on storage.objects;
create policy "vocab admin insert"
on storage.objects for insert
with check (bucket_id = 'vocab' and public.is_admin(auth.uid()));

drop policy if exists "vocab admin update" on storage.objects;
create policy "vocab admin update"
on storage.objects for update
using (bucket_id = 'vocab' and public.is_admin(auth.uid()))
with check (bucket_id = 'vocab' and public.is_admin(auth.uid()));

drop policy if exists "vocab admin delete" on storage.objects;
create policy "vocab admin delete"
on storage.objects for delete
using (bucket_id = 'vocab' and public.is_admin(auth.uid()));

-- Storage bucket for lesson patterns
insert into storage.buckets (id, name, public)
values ('patterns', 'patterns', true)
on conflict (id) do nothing;

drop policy if exists "patterns public read" on storage.objects;
create policy "patterns public read"
on storage.objects for select
using (bucket_id = 'patterns');

drop policy if exists "patterns admin insert" on storage.objects;
create policy "patterns admin insert"
on storage.objects for insert
with check (bucket_id = 'patterns' and public.is_admin(auth.uid()));

drop policy if exists "patterns admin update" on storage.objects;
create policy "patterns admin update"
on storage.objects for update
using (bucket_id = 'patterns' and public.is_admin(auth.uid()))
with check (bucket_id = 'patterns' and public.is_admin(auth.uid()));

drop policy if exists "patterns admin delete" on storage.objects;
create policy "patterns admin delete"
on storage.objects for delete
using (bucket_id = 'patterns' and public.is_admin(auth.uid()));

-- promote first admin manually (replace with your user id)
-- update public.profiles set is_admin = true where id = 'YOUR-USER-UUID';

-- Volunteer scheduling
create table if not exists public.volunteer_slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  seats_available integer not null default 1 check (seats_available > 0),
  details text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists volunteer_slots_starts_at_idx on public.volunteer_slots (starts_at);
create index if not exists volunteer_slots_active_starts_at_idx on public.volunteer_slots (is_active, starts_at);

create table if not exists public.volunteer_signups (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.volunteer_slots(id) on delete cascade,
  volunteer_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists volunteer_signups_slot_id_idx on public.volunteer_signups (slot_id);
create unique index if not exists volunteer_signups_slot_name_unique_idx
on public.volunteer_signups (slot_id, lower(trim(volunteer_name)));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_volunteer_slots_updated_at on public.volunteer_slots;
create trigger set_volunteer_slots_updated_at
before update on public.volunteer_slots
for each row execute function public.set_updated_at();

alter table public.volunteer_slots enable row level security;
alter table public.volunteer_signups enable row level security;

drop policy if exists "volunteer slots readable by all" on public.volunteer_slots;
create policy "volunteer slots readable by all"
on public.volunteer_slots for select
using (true);

drop policy if exists "volunteer slots admin write" on public.volunteer_slots;
create policy "volunteer slots admin write"
on public.volunteer_slots for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "volunteer signups readable by all" on public.volunteer_signups;
create policy "volunteer signups readable by all"
on public.volunteer_signups for select
using (true);

drop policy if exists "volunteer signups open insert" on public.volunteer_signups;
create policy "volunteer signups open insert"
on public.volunteer_signups for insert
with check (
  length(trim(volunteer_name)) > 0
  and exists (
    select 1
    from public.volunteer_slots s
    where s.id = slot_id
      and s.is_active = true
  )
);

drop policy if exists "volunteer signups admin write" on public.volunteer_signups;
create policy "volunteer signups admin write"
on public.volunteer_signups for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- Live quiz
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  lesson_ids uuid[] not null default '{}'::uuid[],
  join_code text not null unique,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished')),
  question_duration_seconds integer not null default 20 check (question_duration_seconds >= 5),
  current_question_index integer not null default -1,
  question_started_at timestamptz,
  question_ends_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.quiz_sessions add column if not exists lesson_ids uuid[] not null default '{}'::uuid[];
update public.quiz_sessions
set lesson_ids = array[lesson_id]
where coalesce(array_length(lesson_ids, 1), 0) = 0;

create index if not exists quiz_sessions_join_code_idx on public.quiz_sessions (join_code);
create index if not exists quiz_sessions_status_idx on public.quiz_sessions (status);
create unique index if not exists quiz_sessions_host_one_open_idx
on public.quiz_sessions (host_user_id)
where status in ('waiting', 'active');

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  question_order integer not null,
  prompt_vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  correct_vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  option_vocab_ids uuid[] not null,
  prompt_image_url text,
  created_at timestamptz not null default now(),
  unique (session_id, question_order)
);

create index if not exists quiz_questions_session_idx on public.quiz_questions (session_id, question_order);

create table if not exists public.quiz_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  guest_token text,
  nickname text not null,
  real_name text,
  is_guest boolean not null default false,
  is_removed boolean not null default false,
  score integer not null default 0,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (session_id, user_id),
  unique (session_id, guest_token)
);

create index if not exists quiz_participants_session_idx on public.quiz_participants (session_id);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  participant_id uuid not null references public.quiz_participants(id) on delete cascade,
  selected_vocab_id uuid not null references public.vocabulary(id) on delete cascade,
  is_correct boolean not null default false,
  points integer not null default 0,
  answered_at timestamptz not null default now(),
  unique (session_id, question_id, participant_id)
);

create index if not exists quiz_answers_session_question_idx on public.quiz_answers (session_id, question_id);

create table if not exists public.word_quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null,
  volunteer_user_id uuid references auth.users(id) on delete set null,
  volunteer_name text,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  selected_language text not null check (selected_language in ('es', 'pt', 'sw', 'chk', 'zh')),
  word_ids uuid[] not null default '{}'::uuid[],
  responses boolean[] not null default '{}'::boolean[],
  current_word_index integer not null default 0 check (current_word_index >= 0),
  mastered_count integer not null default 0 check (mastered_count >= 0),
  score integer check (score between 0 and 100),
  status text not null default 'waiting_for_volunteer'
    check (status in ('waiting_for_volunteer', 'ready', 'active', 'finished', 'cancelled')),
  approved_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists word_quiz_sessions_student_idx
on public.word_quiz_sessions (student_user_id, created_at desc);
create index if not exists word_quiz_sessions_status_idx
on public.word_quiz_sessions (status, created_at desc);
create unique index if not exists word_quiz_sessions_one_open_idx
on public.word_quiz_sessions (student_user_id)
where status in ('waiting_for_volunteer', 'ready', 'active');

create or replace function public.make_quiz_join_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i integer := 0;
begin
  while i < 6 loop
    code := code || substr(chars, (random() * (length(chars) - 1) + 1)::int, 1);
    i := i + 1;
  end loop;
  return code;
end;
$$;

create or replace function public.word_quiz_start_session(
  p_lesson_id uuid,
  p_selected_language text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_lesson public.lessons%rowtype;
  v_profile public.profiles%rowtype;
  v_word_ids uuid[];
  v_session_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_selected_language not in ('es', 'pt', 'sw', 'chk', 'zh') then
    raise exception 'Choose a non-English language';
  end if;

  select *
  into v_lesson
  from public.lessons
  where id = p_lesson_id;

  if v_lesson.id is null then
    raise exception 'Lesson not found';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_user_id;

  select array_agg(w.id order by coalesce(w.sort_order, 2147483647), w.created_at, w.eng)
  into v_word_ids
  from public.words w
  where upper(trim(w.course)) = upper(trim(v_lesson.course))
    and w.lesson = coalesce(v_lesson.sequence_number, v_lesson.lesson_number);

  if coalesce(array_length(v_word_ids, 1), 0) = 0 then
    raise exception 'No words found for this lesson';
  end if;

  update public.word_quiz_sessions
  set status = 'cancelled',
      finished_at = coalesce(finished_at, now())
  where student_user_id = v_user_id
    and status in ('waiting_for_volunteer', 'ready', 'active');

  insert into public.word_quiz_sessions (
    student_user_id,
    student_name,
    lesson_id,
    selected_language,
    word_ids
  )
  values (
    v_user_id,
    coalesce(
      nullif(trim(v_profile.nickname), ''),
      nullif(trim(v_profile.real_name), ''),
      nullif(trim(v_profile.display_name), ''),
      'Student'
    ),
    p_lesson_id,
    p_selected_language,
    v_word_ids
  )
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.word_quiz_approve_session(
  p_session_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.word_quiz_sessions%rowtype;
  v_profile public.profiles%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_volunteer(v_user_id) then
    raise exception 'Volunteer access required';
  end if;

  select *
  into v_session
  from public.word_quiz_sessions
  where id = p_session_id
  for update;

  if v_session.id is null then
    raise exception 'Session not found';
  end if;

  if v_session.status = 'finished' or v_session.status = 'cancelled' then
    raise exception 'This session is already closed';
  end if;

  if v_session.volunteer_user_id is not null and v_session.volunteer_user_id <> v_user_id then
    raise exception 'Another volunteer already approved this session';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_user_id;

  update public.word_quiz_sessions
  set volunteer_user_id = v_user_id,
      volunteer_name = coalesce(
        nullif(trim(v_profile.nickname), ''),
        nullif(trim(v_profile.real_name), ''),
        nullif(trim(v_profile.display_name), ''),
        'Volunteer'
      ),
      status = case when status = 'waiting_for_volunteer' then 'ready' else status end,
      approved_at = coalesce(approved_at, now())
  where id = p_session_id;

  return true;
end;
$$;

create or replace function public.word_quiz_record_response(
  p_session_id uuid,
  p_vocab_id uuid,
  p_mastered boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.word_quiz_sessions%rowtype;
  v_total_words integer;
  v_expected_vocab_id uuid;
  v_next_index integer;
  v_mastered_count integer;
  v_score integer;
  v_responses boolean[];
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_session
  from public.word_quiz_sessions
  where id = p_session_id
  for update;

  if v_session.id is null then
    raise exception 'Session not found';
  end if;

  if v_session.student_user_id <> v_user_id then
    raise exception 'Only the student can submit answers';
  end if;

  if v_session.status not in ('ready', 'active') then
    raise exception 'This session is not ready for answers';
  end if;

  v_total_words := coalesce(array_length(v_session.word_ids, 1), 0);
  if v_total_words = 0 then
    raise exception 'This session has no words';
  end if;

  if v_session.current_word_index >= v_total_words then
    raise exception 'This session is already complete';
  end if;

  v_expected_vocab_id := v_session.word_ids[v_session.current_word_index + 1];
  if v_expected_vocab_id is null or v_expected_vocab_id <> p_vocab_id then
    raise exception 'Word out of order';
  end if;

  v_responses := coalesce(v_session.responses, '{}'::boolean[]) || p_mastered;
  v_mastered_count := v_session.mastered_count + case when p_mastered then 1 else 0 end;
  v_next_index := v_session.current_word_index + 1;

  if v_next_index >= v_total_words then
    v_score := round((v_mastered_count::numeric / v_total_words::numeric) * 100)::int;

    update public.word_quiz_sessions
    set responses = v_responses,
        current_word_index = v_next_index,
        mastered_count = v_mastered_count,
        score = v_score,
        status = 'finished',
        started_at = coalesce(started_at, now()),
        finished_at = now()
    where id = p_session_id;

    insert into public.game_scores (user_id, game_type, score)
    values (v_user_id, 'word_quiz', v_score);

    return jsonb_build_object(
      'finished', true,
      'score', v_score,
      'mastered_count', v_mastered_count,
      'total_words', v_total_words
    );
  end if;

  update public.word_quiz_sessions
  set responses = v_responses,
      current_word_index = v_next_index,
      mastered_count = v_mastered_count,
      status = 'active',
      started_at = coalesce(started_at, now())
  where id = p_session_id;

  return jsonb_build_object(
    'finished', false,
    'score', null,
    'mastered_count', v_mastered_count,
    'total_words', v_total_words,
    'next_word_index', v_next_index
  );
end;
$$;

create or replace function public.quiz_start_session_multi(
  p_lesson_ids uuid[],
  p_question_count integer default 10,
  p_question_duration_seconds integer default 20
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid;
  v_join_code text;
  v_prompt record;
  v_distractor record;
  v_option_ids uuid[];
  v_lesson_ids uuid[];
  v_primary_lesson uuid;
  v_available_count integer := 0;
  v_question_count integer;
  v_duration integer := greatest(5, least(coalesce(p_question_duration_seconds, 20), 60));
  v_order integer := 0;
  v_prompt_en_key text;
  v_prompt_es_key text;
  v_prompt_pt_key text;
  v_selected_en_keys text[];
  v_selected_es_keys text[];
  v_selected_pt_keys text[];
  v_prompt_is_phrase boolean := false;
begin
  v_lesson_ids := array(
    select distinct lesson_id
    from unnest(coalesce(p_lesson_ids, '{}'::uuid[])) as lesson_id
    where lesson_id is not null
  );
  v_primary_lesson := v_lesson_ids[1];

  if v_primary_lesson is null then
    raise exception 'At least one lesson is required';
  end if;

  if auth.uid() is null or not public.is_admin(auth.uid()) then
    raise exception 'Only teachers can host quizzes';
  end if;

  select id
  into v_session_id
  from public.quiz_sessions
  where host_user_id = auth.uid()
    and status in ('waiting', 'active')
  order by created_at desc
  limit 1;

  if v_session_id is not null then
    return v_session_id;
  end if;

  select count(*)
  into v_available_count
  from public.vocabulary
  where lesson_id = any(v_lesson_ids);

  if v_available_count = 0 then
    raise exception 'No vocabulary exists for the selected lessons';
  end if;

  v_question_count := greatest(1, least(coalesce(p_question_count, v_available_count), v_available_count));

  loop
    v_join_code := public.make_quiz_join_code();
    exit when not exists (
      select 1 from public.quiz_sessions where join_code = v_join_code and created_at > now() - interval '12 hours'
    );
  end loop;

  insert into public.quiz_sessions (
    host_user_id,
    lesson_id,
    lesson_ids,
    join_code,
    question_duration_seconds
  )
  values (
    auth.uid(),
    v_primary_lesson,
    v_lesson_ids,
    v_join_code,
    v_duration
  )
  returning id into v_session_id;

  for v_prompt in
    select id, image_url, item_type, english_text, spanish_text, portuguese_text
    from public.vocabulary
    where lesson_id = any(v_lesson_ids)
    order by random()
    limit v_question_count
  loop
    v_prompt_en_key := lower(trim(coalesce(v_prompt.english_text, '')));
    v_prompt_es_key := lower(trim(coalesce(v_prompt.spanish_text, '')));
    v_prompt_pt_key := lower(trim(coalesce(v_prompt.portuguese_text, '')));

    v_option_ids := array[v_prompt.id];
    v_selected_en_keys := array[v_prompt_en_key];
    v_selected_es_keys := array[v_prompt_es_key];
    v_selected_pt_keys := array[v_prompt_pt_key];
    v_prompt_is_phrase := (
      coalesce(lower(trim(v_prompt.item_type)), '') = 'phrase'
      or trim(coalesce(v_prompt.english_text, '')) ~ '\s'
    );

    for v_distractor in
      select
        id,
        lower(trim(coalesce(english_text, ''))) as en_key,
        lower(trim(coalesce(spanish_text, ''))) as es_key,
        lower(trim(coalesce(portuguese_text, ''))) as pt_key
      from public.vocabulary
      where lesson_id = any(v_lesson_ids)
        and id <> v_prompt.id
        and (
          coalesce(lower(trim(item_type)), '') = 'phrase'
          or trim(coalesce(english_text, '')) ~ '\s'
        ) = v_prompt_is_phrase
      order by random()
    loop
      if v_distractor.en_key = any(v_selected_en_keys)
         or v_distractor.es_key = any(v_selected_es_keys)
         or v_distractor.pt_key = any(v_selected_pt_keys) then
        continue;
      end if;

      v_option_ids := array_append(v_option_ids, v_distractor.id);
      v_selected_en_keys := array_append(v_selected_en_keys, v_distractor.en_key);
      v_selected_es_keys := array_append(v_selected_es_keys, v_distractor.es_key);
      v_selected_pt_keys := array_append(v_selected_pt_keys, v_distractor.pt_key);

      exit when array_length(v_option_ids, 1) >= 4;
    end loop;

    if array_length(v_option_ids, 1) < 4 then
      for v_distractor in
        select
          id,
          lower(trim(coalesce(english_text, ''))) as en_key,
          lower(trim(coalesce(spanish_text, ''))) as es_key,
          lower(trim(coalesce(portuguese_text, ''))) as pt_key
        from public.vocabulary
        where id <> all(v_option_ids)
          and (
            coalesce(lower(trim(item_type)), '') = 'phrase'
            or trim(coalesce(english_text, '')) ~ '\s'
          ) = v_prompt_is_phrase
        order by random()
      loop
        if v_distractor.en_key = any(v_selected_en_keys)
           or v_distractor.es_key = any(v_selected_es_keys)
           or v_distractor.pt_key = any(v_selected_pt_keys) then
          continue;
        end if;

        v_option_ids := array_append(v_option_ids, v_distractor.id);
        v_selected_en_keys := array_append(v_selected_en_keys, v_distractor.en_key);
        v_selected_es_keys := array_append(v_selected_es_keys, v_distractor.es_key);
        v_selected_pt_keys := array_append(v_selected_pt_keys, v_distractor.pt_key);

        exit when array_length(v_option_ids, 1) >= 4;
      end loop;
    end if;

    if array_length(v_option_ids, 1) < 4 then
      for v_distractor in
        select
          id,
          lower(trim(coalesce(english_text, ''))) as en_key,
          lower(trim(coalesce(spanish_text, ''))) as es_key,
          lower(trim(coalesce(portuguese_text, ''))) as pt_key
        from public.vocabulary
        where id <> all(v_option_ids)
        order by random()
      loop
        if v_distractor.en_key = any(v_selected_en_keys)
           or v_distractor.es_key = any(v_selected_es_keys)
           or v_distractor.pt_key = any(v_selected_pt_keys) then
          continue;
        end if;

        v_option_ids := array_append(v_option_ids, v_distractor.id);
        v_selected_en_keys := array_append(v_selected_en_keys, v_distractor.en_key);
        v_selected_es_keys := array_append(v_selected_es_keys, v_distractor.es_key);
        v_selected_pt_keys := array_append(v_selected_pt_keys, v_distractor.pt_key);

        exit when array_length(v_option_ids, 1) >= 4;
      end loop;
    end if;

    select array_agg(option_id order by random())
    into v_option_ids
    from unnest(v_option_ids) as option_id;

    insert into public.quiz_questions (
      session_id,
      question_order,
      prompt_vocab_id,
      correct_vocab_id,
      option_vocab_ids,
      prompt_image_url
    )
    values (
      v_session_id,
      v_order,
      v_prompt.id,
      v_prompt.id,
      coalesce(v_option_ids, array[v_prompt.id]),
      v_prompt.image_url
    );

    v_order := v_order + 1;
  end loop;

  if v_order = 0 then
    raise exception 'No vocabulary exists for the selected lessons';
  end if;

  return v_session_id;
end;
$$;

create or replace function public.quiz_start_session(
  p_lesson_id uuid,
  p_question_count integer default 10,
  p_question_duration_seconds integer default 20
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.quiz_start_session_multi(
    array[p_lesson_id],
    p_question_count,
    p_question_duration_seconds
  );
end;
$$;

create or replace function public.quiz_join_session(
  p_join_code text,
  p_nickname text,
  p_guest_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_participant public.quiz_participants%rowtype;
  v_user_id uuid := auth.uid();
  v_nickname text := trim(coalesce(p_nickname, ''));
  v_join_code text := upper(regexp_replace(trim(coalesce(p_join_code, '')), '[^A-Za-z0-9]', '', 'g'));
  v_guest_token text := nullif(trim(coalesce(p_guest_token, '')), '');
begin
  if v_nickname = '' then
    raise exception 'Nickname is required';
  end if;

  if v_join_code = '' then
    raise exception 'Join code is required';
  end if;

  select *
  into v_session
  from public.quiz_sessions
  where upper(join_code) = v_join_code
  order by created_at desc
  limit 1;

  if v_session.id is null then
    raise exception 'Quiz not found for that join code';
  end if;

  if v_session.status = 'finished' then
    raise exception 'Quiz has already ended';
  end if;

  if v_user_id is not null then
    insert into public.quiz_participants (
      session_id,
      user_id,
      nickname,
      real_name,
      is_guest,
      is_removed,
      last_seen_at
    )
    values (
      v_session.id,
      v_user_id,
      v_nickname,
      (
        select p.real_name
        from public.profiles p
        where p.id = v_user_id
        limit 1
      ),
      false,
      false,
      now()
    )
    on conflict (session_id, user_id)
    do update set
      nickname = excluded.nickname,
      real_name = excluded.real_name,
      is_removed = false,
      last_seen_at = now()
    returning * into v_participant;
  else
    if v_guest_token is null then
      raise exception 'Guest token is required for anonymous players';
    end if;

    insert into public.quiz_participants (
      session_id,
      guest_token,
      nickname,
      is_guest,
      is_removed,
      last_seen_at
    )
    values (
      v_session.id,
      v_guest_token,
      v_nickname,
      true,
      false,
      now()
    )
    on conflict (session_id, guest_token)
    do update set
      nickname = excluded.nickname,
      is_removed = false,
      last_seen_at = now()
    returning * into v_participant;
  end if;

  if v_participant.id is null then
    raise exception 'Unable to join quiz';
  end if;

  return jsonb_build_object(
    'session_id', v_session.id,
    'participant_id', v_participant.id,
    'join_code', v_session.join_code
  );
end;
$$;

create or replace function public.quiz_submit_answer(
  p_session_id uuid,
  p_question_id uuid,
  p_participant_id uuid,
  p_selected_vocab_id uuid,
  p_guest_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_question public.quiz_questions%rowtype;
  v_participant public.quiz_participants%rowtype;
  v_existing_points integer := 0;
  v_points integer := 0;
  v_correct boolean := false;
  v_remaining numeric := 0;
  v_active_participant_count integer := 0;
  v_answered_count integer := 0;
  v_guest_token text := nullif(trim(coalesce(p_guest_token, '')), '');
begin
  select * into v_session from public.quiz_sessions where id = p_session_id;
  if v_session.id is null then
    raise exception 'Quiz not found';
  end if;

  if v_session.status <> 'active' then
    raise exception 'Quiz is not active';
  end if;

  if v_session.question_ends_at is null or now() > v_session.question_ends_at then
    raise exception 'Question is closed';
  end if;

  select * into v_question
  from public.quiz_questions
  where id = p_question_id and session_id = p_session_id;

  if v_question.id is null then
    raise exception 'Question not found';
  end if;

  select * into v_participant
  from public.quiz_participants
  where id = p_participant_id
    and session_id = p_session_id;

  if v_participant.id is null then
    raise exception 'Participant not found';
  end if;

  if v_participant.is_removed then
    raise exception 'You have been removed by the teacher';
  end if;

  if v_participant.user_id is not null and v_participant.user_id <> auth.uid() then
    raise exception 'Not authorized for this participant';
  end if;

  if v_participant.user_id is null and (v_guest_token is null or v_guest_token <> v_participant.guest_token) then
    raise exception 'Guest token mismatch';
  end if;

  v_correct := (p_selected_vocab_id = v_question.correct_vocab_id);
  v_remaining := extract(epoch from (v_session.question_ends_at - now()));
  if v_correct then
    v_points := 1000 + floor(greatest(v_remaining, 0) * 20)::int;
  else
    v_points := 0;
  end if;

  select points into v_existing_points
  from public.quiz_answers
  where session_id = p_session_id
    and question_id = p_question_id
    and participant_id = p_participant_id;

  v_existing_points := coalesce(v_existing_points, 0);

  insert into public.quiz_answers (
    session_id,
    question_id,
    participant_id,
    selected_vocab_id,
    is_correct,
    points,
    answered_at
  )
  values (
    p_session_id,
    p_question_id,
    p_participant_id,
    p_selected_vocab_id,
    v_correct,
    v_points,
    now()
  )
  on conflict (session_id, question_id, participant_id)
  do update set
    selected_vocab_id = excluded.selected_vocab_id,
    is_correct = excluded.is_correct,
    points = excluded.points,
    answered_at = now();

  update public.quiz_participants
  set
    score = greatest(0, score - v_existing_points + v_points),
    last_seen_at = now()
  where id = p_participant_id;

  select count(*)
  into v_active_participant_count
  from public.quiz_participants
  where session_id = p_session_id
    and is_removed = false;

  if v_active_participant_count > 0 and v_question.question_order = v_session.current_question_index then
    select count(distinct qa.participant_id)
    into v_answered_count
    from public.quiz_answers qa
    join public.quiz_participants qp
      on qp.id = qa.participant_id
     and qp.session_id = qa.session_id
    where qa.session_id = p_session_id
      and qa.question_id = p_question_id
      and qp.is_removed = false;

    if v_answered_count >= v_active_participant_count then
      update public.quiz_sessions
      set question_ends_at = now()
      where id = p_session_id
        and status = 'active'
        and current_question_index = v_question.question_order;
    end if;
  end if;

  return jsonb_build_object(
    'is_correct', v_correct,
    'points', v_points
  );
end;
$$;

create or replace function public.quiz_advance_session(
  p_session_id uuid,
  p_action text default 'next'
)
returns public.quiz_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_question_count integer := 0;
  v_next_index integer := 0;
begin
  select * into v_session from public.quiz_sessions where id = p_session_id;
  if v_session.id is null then
    raise exception 'Quiz not found';
  end if;

  if auth.uid() is null or (v_session.host_user_id <> auth.uid() and not public.is_admin(auth.uid())) then
    raise exception 'Only the host teacher can control this quiz';
  end if;

  select count(*) into v_question_count
  from public.quiz_questions
  where session_id = p_session_id;

  if lower(coalesce(p_action, 'next')) = 'end' then
    update public.quiz_sessions
    set
      status = 'finished',
      finished_at = now(),
      question_ends_at = now()
    where id = p_session_id
    returning * into v_session;
    return v_session;
  end if;

  if v_session.status = 'waiting' then
    v_next_index := 0;
  else
    v_next_index := v_session.current_question_index + 1;
  end if;

  if v_next_index >= v_question_count then
    update public.quiz_sessions
    set
      status = 'finished',
      finished_at = now(),
      question_ends_at = now()
    where id = p_session_id
    returning * into v_session;
    return v_session;
  end if;

  update public.quiz_sessions
  set
    status = 'active',
    started_at = coalesce(started_at, now()),
    current_question_index = v_next_index,
    question_started_at = now(),
    question_ends_at = now() + make_interval(secs => question_duration_seconds)
  where id = p_session_id
  returning * into v_session;

  return v_session;
end;
$$;

create or replace function public.quiz_set_question_duration(
  p_session_id uuid,
  p_question_duration_seconds integer
)
returns public.quiz_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
  v_duration integer := greatest(5, least(coalesce(p_question_duration_seconds, 20), 120));
begin
  select * into v_session from public.quiz_sessions where id = p_session_id;
  if v_session.id is null then
    raise exception 'Quiz not found';
  end if;

  if auth.uid() is null or (v_session.host_user_id <> auth.uid() and not public.is_admin(auth.uid())) then
    raise exception 'Only the host teacher can change duration';
  end if;

  update public.quiz_sessions
  set
    question_duration_seconds = v_duration,
    question_ends_at = case
      when status = 'active' and question_started_at is not null
        then question_started_at + make_interval(secs => v_duration)
      else question_ends_at
    end
  where id = p_session_id
  returning * into v_session;

  return v_session;
end;
$$;

create or replace function public.quiz_close_current_question(
  p_session_id uuid
)
returns public.quiz_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
begin
  select * into v_session from public.quiz_sessions where id = p_session_id;
  if v_session.id is null then
    raise exception 'Quiz not found';
  end if;

  if auth.uid() is null or (v_session.host_user_id <> auth.uid() and not public.is_admin(auth.uid())) then
    raise exception 'Only the host teacher can close the question';
  end if;

  if v_session.status <> 'active' then
    return v_session;
  end if;

  update public.quiz_sessions
  set question_ends_at = now()
  where id = p_session_id
    and status = 'active'
    and question_ends_at is not null
    and question_ends_at > now()
  returning * into v_session;

  if v_session.id is null then
    select * into v_session from public.quiz_sessions where id = p_session_id;
  end if;

  return v_session;
end;
$$;

create or replace function public.quiz_remove_participant(
  p_session_id uuid,
  p_participant_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.quiz_sessions%rowtype;
begin
  select * into v_session from public.quiz_sessions where id = p_session_id;
  if v_session.id is null then
    raise exception 'Quiz not found';
  end if;

  if auth.uid() is null or (v_session.host_user_id <> auth.uid() and not public.is_admin(auth.uid())) then
    raise exception 'Only the host teacher can remove players';
  end if;

  update public.quiz_participants
  set is_removed = true
  where id = p_participant_id and session_id = p_session_id;
end;
$$;

alter table public.quiz_sessions enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_participants enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.word_quiz_sessions enable row level security;

drop policy if exists "quiz sessions read all" on public.quiz_sessions;
create policy "quiz sessions read all"
on public.quiz_sessions for select
using (true);

drop policy if exists "quiz sessions host write" on public.quiz_sessions;
create policy "quiz sessions host write"
on public.quiz_sessions for all
using (auth.uid() is not null and (host_user_id = auth.uid() or public.is_admin(auth.uid())))
with check (auth.uid() is not null and (host_user_id = auth.uid() or public.is_admin(auth.uid())));

drop policy if exists "quiz questions read all" on public.quiz_questions;
create policy "quiz questions read all"
on public.quiz_questions for select
using (true);

drop policy if exists "quiz participants read all" on public.quiz_participants;
create policy "quiz participants read all"
on public.quiz_participants for select
using (true);

drop policy if exists "quiz answers read all" on public.quiz_answers;
create policy "quiz answers read all"
on public.quiz_answers for select
using (true);

drop policy if exists "word quiz sessions relevant read" on public.word_quiz_sessions;
create policy "word quiz sessions relevant read"
on public.word_quiz_sessions for select
using (
  auth.uid() = student_user_id
  or auth.uid() = volunteer_user_id
  or (status = 'waiting_for_volunteer' and public.is_volunteer(auth.uid()))
);

grant execute on function public.quiz_start_session(uuid, integer, integer) to authenticated;
grant execute on function public.quiz_start_session_multi(uuid[], integer, integer) to authenticated;
grant execute on function public.quiz_join_session(text, text, text) to anon, authenticated;
grant execute on function public.quiz_submit_answer(uuid, uuid, uuid, uuid, text) to anon, authenticated;
grant execute on function public.quiz_advance_session(uuid, text) to authenticated;
grant execute on function public.quiz_set_question_duration(uuid, integer) to authenticated;
grant execute on function public.quiz_close_current_question(uuid) to authenticated;
grant execute on function public.quiz_remove_participant(uuid, uuid) to authenticated;
grant execute on function public.word_quiz_start_session(uuid, text) to authenticated;
grant execute on function public.word_quiz_approve_session(uuid) to authenticated;
grant execute on function public.word_quiz_record_response(uuid, uuid, boolean) to authenticated;
grant execute on function public.record_ordinals_round(boolean) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'quiz_sessions'
  ) then
    alter publication supabase_realtime add table public.quiz_sessions;
  end if;

  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'quiz_participants'
  ) then
    alter publication supabase_realtime add table public.quiz_participants;
  end if;

  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'quiz_answers'
  ) then
    alter publication supabase_realtime add table public.quiz_answers;
  end if;

  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'volunteer_slots'
  ) then
    alter publication supabase_realtime add table public.volunteer_slots;
  end if;

  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'volunteer_signups'
  ) then
    alter publication supabase_realtime add table public.volunteer_signups;
  end if;
end
$$;
