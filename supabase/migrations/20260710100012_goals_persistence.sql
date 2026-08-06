-- Goal Architecture Sprint 2: goals portfolio persistence (organizational layer only).
-- @see docs/architecture/goal-architecture.md

CREATE TABLE public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  description text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'complete', 'retired', 'archived')),
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  archived_at timestamptz
);

CREATE INDEX goals_user_id_status_idx ON public.goals (user_id, status);
CREATE INDEX goals_user_id_display_order_idx ON public.goals (user_id, display_order, created_at);

CREATE TABLE public.goal_habits (
  goal_id uuid NOT NULL REFERENCES public.goals (id) ON DELETE CASCADE,
  habit_id uuid NOT NULL REFERENCES public.habits (id) ON DELETE CASCADE,
  associated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (goal_id, habit_id),
  CONSTRAINT goal_habits_one_goal_per_habit UNIQUE (habit_id)
);

CREATE INDEX goal_habits_goal_id_idx ON public.goal_habits (goal_id);

ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_habits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their goals"
ON public.goals
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can manage their goal habit links"
ON public.goal_habits
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.goals
    WHERE goals.id = goal_habits.goal_id
      AND goals.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.goals
    WHERE goals.id = goal_habits.goal_id
      AND goals.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1
    FROM public.habits
    WHERE habits.id = goal_habits.habit_id
      AND habits.user_id = auth.uid()
  )
);
