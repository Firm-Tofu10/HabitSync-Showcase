-- Phase 0: allow authenticated users to manage scenarios for their own habits.
CREATE POLICY "Users can access their scenarios"
ON public.scenarios
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.habits
    WHERE habits.id = scenarios.habit_id
      AND habits.user_id = auth.uid()
  )
);
