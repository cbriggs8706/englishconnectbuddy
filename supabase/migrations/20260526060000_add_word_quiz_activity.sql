alter table public.words add column if not exists swa text not null default '';
alter table public.words add column if not exists chk text not null default '';
alter table public.words add column if not exists zhs text not null default '';

create or replace function public.is_volunteer(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_volunteer from public.profiles where id = uid), false);
$$;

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

alter table public.word_quiz_sessions enable row level security;

drop policy if exists "word quiz sessions relevant read" on public.word_quiz_sessions;
create policy "word quiz sessions relevant read"
on public.word_quiz_sessions for select
using (
  auth.uid() = student_user_id
  or auth.uid() = volunteer_user_id
  or (status = 'waiting_for_volunteer' and public.is_volunteer(auth.uid()))
);

grant execute on function public.word_quiz_start_session(uuid, text) to authenticated;
grant execute on function public.word_quiz_approve_session(uuid) to authenticated;
grant execute on function public.word_quiz_record_response(uuid, uuid, boolean) to authenticated;
