-- Migration 28 remote DDL parity (M2 core experience):
-- Adds optional habit measurement unit and Focus-to-Habit linkage columns.
-- Local repository schema contract only (not deployed to Supabase during local-only PWA milestone).

ALTER TABLE public.habits
  ADD COLUMN IF NOT EXISTS unit TEXT;

ALTER TABLE public.pomodoro_sessions
  ADD COLUMN IF NOT EXISTS linked_habit_id TEXT;

ALTER TABLE public.pomodoro_sessions
  ADD COLUMN IF NOT EXISTS linked_habit_name TEXT;
