-- Phase 0: add import provenance columns for Kovaaks deduplication.
ALTER TABLE public.logs
  ADD COLUMN source text NOT NULL DEFAULT 'manual';

ALTER TABLE public.logs
  ADD COLUMN external_id text;
