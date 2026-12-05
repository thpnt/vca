-- Exercise sessions (one per attempt, tied to an exercise version) and their answers.
-- RLS on, no policy: backend only. A session left `in_progress` for over an hour reads as abandoned (#9).

create table public.exercise_sessions (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  patient_id uuid not null references public.patients (id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'abandoned')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score int,
  question_count int not null
);

create index exercise_sessions_exercise_id_idx on public.exercise_sessions (exercise_id);
create index exercise_sessions_patient_id_idx on public.exercise_sessions (patient_id, started_at);

create table public.exercise_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exercise_sessions (id) on delete cascade,
  question_id text not null,
  option_id text not null,
  correct boolean not null,
  response_ms int not null check (response_ms >= 0),
  answered_at timestamptz not null default now(),
  unique (session_id, question_id)
);

alter table public.exercise_sessions enable row level security;
alter table public.exercise_answers enable row level security;
