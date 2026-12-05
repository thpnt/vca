-- Voice profiles: a family member's cloned ElevenLabs voice and their recorded consent.
-- The voice sample itself is never stored. RLS on, no policy: backend only.

create table public.voice_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  voice_id text not null,
  consent_text text not null,
  consented_at timestamptz not null,
  mode text not null check (mode in ('mock', 'live')),
  created_at timestamptz not null default now()
);

create index voice_profiles_profile_id_idx on public.voice_profiles (profile_id);

alter table public.voice_profiles enable row level security;
