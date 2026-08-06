-- Phase 0: idempotent seed helper for standard Aim Training metrics on a habit.
CREATE OR REPLACE FUNCTION public.seed_aim_training_metrics(p_habit_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.metrics (habit_id, name, unit, direction, baseline, target)
  SELECT p_habit_id, v.name, v.unit, v.direction, NULL, NULL
  FROM (
    VALUES
      ('Accuracy', '%', 'higher_better'),
      ('Score', 'points', 'higher_better'),
      ('Kills', 'count', 'higher_better'),
      ('Misses', 'count', 'lower_better'),
      ('Targets', 'count', 'higher_better')
  ) AS v(name, unit, direction)
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.metrics m
    WHERE m.habit_id = p_habit_id
      AND m.name = v.name
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_aim_training_metrics(uuid) TO authenticated;
