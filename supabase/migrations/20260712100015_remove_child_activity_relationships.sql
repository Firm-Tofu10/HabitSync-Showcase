-- Alpha Refinement: remove child_activity relationship type (replaced by Activity Types).

DELETE FROM public.habit_relationships
WHERE relationship_type = 'child_activity';

DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  WHERE nsp.nspname = 'public'
    AND rel.relname = 'habit_relationships'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) LIKE '%relationship_type%';

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.habit_relationships DROP CONSTRAINT %I', constraint_name);
  END IF;
END $$;

ALTER TABLE public.habit_relationships
  ADD CONSTRAINT habit_relationships_relationship_type_check
  CHECK (relationship_type IN ('equivalent', 'replaces'));
