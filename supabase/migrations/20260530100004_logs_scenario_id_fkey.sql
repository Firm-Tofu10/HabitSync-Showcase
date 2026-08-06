-- Phase 0: enforce valid scenario references on log session headers.
ALTER TABLE public.logs
  ADD CONSTRAINT logs_scenario_id_fkey
  FOREIGN KEY (scenario_id) REFERENCES public.scenarios(id) ON DELETE SET NULL;
