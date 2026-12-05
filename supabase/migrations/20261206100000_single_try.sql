-- Two options per question: one try, no hint. Second tries only exist in demo data (reset by the seed).
delete from public.exercise_answers where attempt = 2;
alter table public.exercise_answers drop column attempt; -- also drops the unique constraint that includes it
alter table public.exercise_answers add constraint exercise_answers_session_id_question_id_key unique (session_id, question_id);
