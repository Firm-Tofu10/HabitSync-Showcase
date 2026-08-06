-- Goal Architecture Sprint 6: Goal Review Product Memory artifacts.
-- @see docs/architecture/experience-architecture/product-memory.md

CREATE TABLE public.goal_review_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  goal_id uuid NOT NULL REFERENCES public.goals (id) ON DELETE CASCADE,
  horizon text NOT NULL CHECK (horizon IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  reference_date date NOT NULL,
  period_start_date_key date NOT NULL,
  period_end_date_key date NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  generated_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL,
  CONSTRAINT goal_review_artifacts_unique_period
    UNIQUE (goal_id, horizon, period_start_date_key, period_end_date_key)
);

CREATE INDEX goal_review_artifacts_goal_id_generated_at_idx
  ON public.goal_review_artifacts (goal_id, generated_at DESC);

CREATE INDEX goal_review_artifacts_user_id_idx
  ON public.goal_review_artifacts (user_id);

ALTER TABLE public.goal_review_artifacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their goal review artifacts"
ON public.goal_review_artifacts
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.goals
    WHERE goals.id = goal_review_artifacts.goal_id
      AND goals.user_id = auth.uid()
  )
);
