# new-migration

Safely add a new SQLite migration to SuperHabits. Plan-first.

---

Apply db-and-sync-invariants skill.
Use data-agent subagent.

Migration request: {{change}}

Rules:
- Migrations are append-only: never edit an existing `if (version < N)` block, and never modify the bootstrap DDL.
- Current stored schema version: 25. New migration: append a new `if (version < 26) { ... }` block at the end of `runMigrations()` in `core/db/client.ts` (there are no numbered migration files).
- Read core/db/client.ts completely before writing anything.
- schema.sql is reference only — do not update it. `core/db/migrations/` holds only a Supabase reference SQL, not runtime migration files.
- After migration, update TypeScript types in core/db/types.ts.

Plan first:
1. Exact SQL for the migration
2. Updated TypeScript type(s) in core/db/types.ts
3. Any data.ts functions that need updating
4. Confirm migration number

Wait for approval, then implement.
Run `npm run typecheck`, `npm run lint:nocache`, and `npm run supabase:schema:validate` after.
