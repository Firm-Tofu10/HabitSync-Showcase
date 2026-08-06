-- Phase 2B.4: preserve import session time and source metadata for analytics.
ALTER TABLE public.logs
  ADD COLUMN session_timestamp timestamptz;

ALTER TABLE public.logs
  ADD COLUMN metadata jsonb;

COMMENT ON COLUMN public.logs.session_timestamp IS
  'Exact session instant from import (e.g. Kovaaks filename timestamp). NULL for legacy rows.';

COMMENT ON COLUMN public.logs.metadata IS
  'Optional import provenance and raw summary fields. Does not duplicate log_entries metrics.';
