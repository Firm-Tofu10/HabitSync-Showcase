-- Phase 2B.4: indexes for habit-scoped log queries used by analytics and logs UI.
--
-- logs_habit_id_session_timestamp_idx: primary ordering for imported sessions
--   (fetchSessionsForHabit, logs list DESC by session time).
-- logs_habit_id_date_idx: fallback ordering for legacy rows with NULL session_timestamp.
-- logs_habit_id_source_idx: filter imported vs manual logs (e.g. source = ''kovaaks'').

CREATE INDEX logs_habit_id_session_timestamp_idx
  ON public.logs (habit_id, session_timestamp DESC NULLS LAST);

CREATE INDEX logs_habit_id_date_idx
  ON public.logs (habit_id, date DESC);

CREATE INDEX logs_habit_id_source_idx
  ON public.logs (habit_id, source);
