alter table public.patient_members
  add column relationship text,
  add column nickname text,
  add column about text,
  add column traits text[] not null default '{}',
  add column portrait_url text;

-- Only fictional demo readings have a public preview. Real cloning samples are discarded.
alter table public.voice_profiles add column preview_url text;
