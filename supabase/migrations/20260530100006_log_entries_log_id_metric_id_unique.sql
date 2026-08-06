-- Phase 0: one metric value per log session.
ALTER TABLE public.log_entries
  ADD CONSTRAINT log_entries_log_id_metric_id_key UNIQUE (log_id, metric_id);
