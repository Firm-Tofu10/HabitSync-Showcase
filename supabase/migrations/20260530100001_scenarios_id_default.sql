-- Phase 0: align scenarios.id with other tables by auto-generating UUIDs on insert.
ALTER TABLE public.scenarios
  ALTER COLUMN id SET DEFAULT gen_random_uuid();
