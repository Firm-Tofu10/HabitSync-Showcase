-- Phase 5.1: Activity Archetype metadata on habits.
-- Persists archetype selection and per-habit configuration independently from analytics engines.

ALTER TABLE public.habits
  ADD COLUMN IF NOT EXISTS activity_archetype_id text,
  ADD COLUMN IF NOT EXISTS archetype_config jsonb;

COMMENT ON COLUMN public.habits.activity_archetype_id IS
  'Registered activity archetype id (e.g. aim_training, running).';

COMMENT ON COLUMN public.habits.archetype_config IS
  'Per-habit archetype configuration: metrics, categories, context questions, coaching settings.';
