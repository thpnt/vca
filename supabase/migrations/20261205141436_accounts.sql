-- Accounts: profiles, patients and their members (family / patient).
-- RLS is on with no policy: only the backend (service role / postgres) reads and writes.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create index patients_created_by_idx on public.patients (created_by);

create table public.patient_members (
  patient_id uuid not null references public.patients (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('family', 'patient')),
  created_at timestamptz not null default now(),
  primary key (patient_id, profile_id)
);

create index patient_members_profile_id_idx on public.patient_members (profile_id);
-- A patient has at most one login account.
create unique index patient_members_one_patient_account
  on public.patient_members (patient_id) where role = 'patient';

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.patient_members enable row level security;

-- Every auth user gets a profile, whether created by signup or by the admin API.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'display_name', new.email));
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
