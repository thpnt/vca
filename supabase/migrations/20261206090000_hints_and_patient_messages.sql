-- A wrong first answer gets a hint (two options left) and a second try: a question takes up to two answers.
alter table public.exercise_answers add column attempt smallint not null default 1 check (attempt in (1, 2));
alter table public.exercise_answers drop constraint exercise_answers_session_id_question_id_key;
alter table public.exercise_answers add constraint exercise_answers_session_id_question_id_attempt_key
  unique (session_id, question_id, attempt);

-- What the patient sends back to the family after a session: a bisou, or a short voice message.
-- RLS on, no policy: backend only. The audio lives in Storage under patients/<id>/messages/.
create table public.patient_messages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  memory_id uuid references public.memories (id) on delete set null,
  kind text not null check (kind in ('bisou', 'voice')),
  audio_path text,
  created_at timestamptz not null default now(),
  check ((kind = 'voice') = (audio_path is not null))
);

create index patient_messages_patient_id_idx on public.patient_messages (patient_id, created_at desc);

alter table public.patient_messages enable row level security;
