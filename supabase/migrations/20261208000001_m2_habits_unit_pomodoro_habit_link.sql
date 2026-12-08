-- Migration 28 remote DDL parity (M2 core experience):
-- Adds optional habit measurement unit and Focus-to-Habit linkage columns.
-- Local repository schema contract only (not deployed to Supabase during local-only PWA milestone).

ALTER TABLE public.habits
  ADD COLUMN IF NOT EXISTS unit TEXT;

ALTER TABLE public.pomodoro_sessions
  ADD COLUMN IF NOT EXISTS linked_habit_id TEXT;

ALTER TABLE public.pomodoro_sessions
  ADD COLUMN IF NOT EXISTS linked_habit_name TEXT;

CREATE OR REPLACE FUNCTION public.backup_generation_capabilities()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $$ SELECT jsonb_build_object(
  'protocol_version', 2, 'publication_provenance_version', 1,
  'content_verification_version', 1, 'sequence_reservation_version', 1,
  'backup_schema_version', 2, 'scope_version', 11, 'settings_version', 5) $$;
