-- Phase 0 (final): enforce import deduplication for rows with an external_id.
CREATE UNIQUE INDEX logs_habit_id_source_external_id_key
ON public.logs (habit_id, source, external_id)
WHERE external_id IS NOT NULL;
