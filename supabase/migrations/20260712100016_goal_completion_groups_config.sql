-- Goal Completion Groups: goal-scoped completion rules (presentation layer only).
ALTER TABLE public.goals
ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;
