-- Phase 0: prevent duplicate scenario names within the same habit (import resolution).
ALTER TABLE public.scenarios
  ADD CONSTRAINT scenarios_habit_id_name_key UNIQUE (habit_id, name);
