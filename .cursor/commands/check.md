# check

Run all quality gates for SuperHabits and report results.

---

Run the full local quality gate for SuperHabits.

From the project root:

1. `npm run typecheck` (`tsc --noEmit`)
2. `npm run lint:nocache` (`eslint . --max-warnings 0`)
3. `npm run build:web`

Report for each:

- Pass / Fail
- If fail: exact error output and file + line

Expected baselines:

- typecheck: 0 errors
- lint: 0 errors, 0 warnings
- build:web: clean export

Final summary: overall Pass / Fail.
If anything fails, identify root cause and suggest fix.
