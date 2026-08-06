-- Alpha Sprint: Habit Relationships — user-defined cross-habit metadata (presentation layer only).
-- Future consumers: Goal Health, Expectation Engine, Investment Strategy, Coaching, Capacity Planning.

CREATE TABLE public.habit_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  source_habit_id uuid NOT NULL REFERENCES public.habits (id) ON DELETE CASCADE,
  target_habit_id uuid NOT NULL REFERENCES public.habits (id) ON DELETE CASCADE,
  relationship_type text NOT NULL
    CHECK (relationship_type IN ('equivalent', 'replaces', 'child_activity')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT habit_relationships_no_self_link
    CHECK (source_habit_id <> target_habit_id),
  CONSTRAINT habit_relationships_unique_edge
    UNIQUE (source_habit_id, target_habit_id, relationship_type)
);

CREATE INDEX habit_relationships_user_id_idx
  ON public.habit_relationships (user_id);

CREATE INDEX habit_relationships_source_habit_id_idx
  ON public.habit_relationships (source_habit_id);

CREATE INDEX habit_relationships_target_habit_id_idx
  ON public.habit_relationships (target_habit_id);

CREATE UNIQUE INDEX habit_relationships_one_replaces_per_source
  ON public.habit_relationships (source_habit_id)
  WHERE relationship_type = 'replaces';

ALTER TABLE public.habit_relationships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their habit relationships"
ON public.habit_relationships
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.habits source_habit
    WHERE source_habit.id = habit_relationships.source_habit_id
      AND source_habit.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1
    FROM public.habits target_habit
    WHERE target_habit.id = habit_relationships.target_habit_id
      AND target_habit.user_id = auth.uid()
  )
);
