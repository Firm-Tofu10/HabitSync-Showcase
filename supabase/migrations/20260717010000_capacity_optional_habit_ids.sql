-- Presentation-only: habits surfaced in Dashboard Optional during vacation.
-- Engine semantics match Hidden (paused) — optional_habit_ids is never used by
-- capacity pause / Focus expectation resolution.

ALTER TABLE public.capacity_events
  ADD COLUMN IF NOT EXISTS optional_habit_ids uuid[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.capacity_events.optional_habit_ids IS
  'Presentation-only vacation Optional habits. Identical to Hidden for capacity/engines.';
