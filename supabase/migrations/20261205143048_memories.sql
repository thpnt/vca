-- Memories, their files, the generation queue and step runs, and exercise versions.
-- RLS on, no policy: backend only. Files live in the private `media` bucket:
--   memories/<memory_id>/source/...     photos and recording (uploaded by the browser via signed URLs)
--   memories/<memory_id>/generated/...  animations, narration audio, ambience, film
--   voice-profiles/<id>/...             voice samples
--   playground/...                      temporary playground files

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  voice_profile_id uuid not null references public.voice_profiles (id),
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'generating', 'ready', 'published', 'failed')),
  transcription text,
  script text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create index memories_patient_id_idx on public.memories (patient_id);
create index memories_author_id_idx on public.memories (author_id);
create index memories_voice_profile_id_idx on public.memories (voice_profile_id);

create table public.memory_assets (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  kind text not null check (kind in ('photo', 'recording', 'animation', 'narration_audio', 'ambience', 'film')),
  position int not null default 0,
  path text not null,
  content_type text not null,
  duration_seconds real,
  created_at timestamptz not null default now(),
  unique (memory_id, kind, position)
);

create table public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  locked_until timestamptz,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index generation_jobs_memory_id_idx on public.generation_jobs (memory_id);
create index generation_jobs_queue_idx on public.generation_jobs (created_at) where status in ('queued', 'running');
-- At most one active job per memory: a double click on "Générer" cannot start two generations.
create unique index generation_jobs_one_active
  on public.generation_jobs (memory_id) where status in ('queued', 'running');

create table public.generation_steps (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  step text not null check (step in ('transcription', 'narration', 'animation', 'tts', 'ambience', 'exercise', 'assembly')),
  item_index int not null default 0,
  status text not null default 'pending' check (status in ('pending', 'running', 'succeeded', 'failed')),
  mode text check (mode in ('mock', 'live')),
  external_request_id text,
  input jsonb,
  output jsonb,
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  unique (memory_id, step, item_index)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  version int not null,
  content jsonb not null,
  created_at timestamptz not null default now(),
  unique (memory_id, version)
);

alter table public.memories enable row level security;
alter table public.memory_assets enable row level security;
alter table public.generation_jobs enable row level security;
alter table public.generation_steps enable row level security;
alter table public.exercises enable row level security;

insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do nothing;
