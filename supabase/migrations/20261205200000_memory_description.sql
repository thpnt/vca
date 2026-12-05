-- The family member now writes the memory's description instead of recording a voice message:
-- the transcription step goes away and its text, when there is one, becomes the description.
alter table public.memories rename column transcription to description;

delete from public.generation_steps where step = 'transcription';
alter table public.generation_steps drop constraint generation_steps_step_check;
alter table public.generation_steps add constraint generation_steps_step_check
  check (step in ('narration', 'animation', 'tts', 'ambience', 'exercise', 'assembly'));

-- Recordings are no longer a memory source (their Storage files are left as they are).
delete from public.memory_assets where kind = 'recording';
alter table public.memory_assets drop constraint memory_assets_kind_check;
alter table public.memory_assets add constraint memory_assets_kind_check
  check (kind in ('photo', 'animation', 'narration_audio', 'ambience', 'film'));
