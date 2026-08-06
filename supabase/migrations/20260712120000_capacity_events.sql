-- Capacity & Life Events Phase 1 — user-declared expectation context (presentation layer only).
-- Does not modify Health, Consistency, or Coaching engines.

CREATE TABLE public.capacity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  type text NOT NULL
    CHECK (type IN ('vacation', 'injury', 'travel', 'busy_period', 'custom')),
  title text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'active', 'completed')),
  notes text,
  expectation_strategy text NOT NULL DEFAULT 'pause'
    CHECK (expectation_strategy IN ('pause', 'reduce')),
  affected_habit_ids uuid[] NOT NULL DEFAULT '{}',
  affected_goal_ids uuid[] NOT NULL DEFAULT '{}',
  active_habit_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT capacity_events_title_not_blank CHECK (char_length(trim(title)) > 0),
  CONSTRAINT capacity_events_date_order CHECK (start_date <= end_date)
);

CREATE INDEX capacity_events_user_id_idx
  ON public.capacity_events (user_id);

CREATE INDEX capacity_events_user_status_idx
  ON public.capacity_events (user_id, status);

CREATE INDEX capacity_events_user_dates_idx
  ON public.capacity_events (user_id, start_date, end_date);

ALTER TABLE public.capacity_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their capacity events"
ON public.capacity_events
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
