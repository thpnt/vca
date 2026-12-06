-- A planned viewing may be the first publication or a replay of an existing souvenir.
alter table public.memories add column scheduled_for timestamptz;
alter table public.patients add column session_rhythm text;
alter table public.patient_messages add column transcript text;
