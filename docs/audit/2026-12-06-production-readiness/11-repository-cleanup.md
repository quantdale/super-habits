# 11 — Repository cleanup plan (2026-12-07)

The owner asked on 2026-12-07 for a cleanup of stale branches and other repository
mess. This replaces the earlier "do not touch" rules for PR #194, the six
worktrees, the stash and the backup branch. The tag `audit/pre-recovery-f242787`
is kept.

## Done

- **7 archive tags pushed.** These are the tips of the branches that were never
  merged, so none of their work is lost:
  - `archive/chore/remove-stale-agent-evidence`
  - `archive/ci/pin-ubuntu-24`
  - `archive/fix/kbd-todo-checkbox`
  - `archive/integration/native-migration-campaign-b`
  - `archive/ui/v2-p12-todo`
  - `archive/wip/local-only-mode`
  - `archive/wip/web-console-warnings`

## Not done: blocked by the agent permission classifier, waiting for the owner

Every step below is lossless. Each deleted ref is either already in `main` (a
squash-merged PR, restorable from the PR page) or kept by a tag. All tip SHAs
are in [`evidence/cleanup-remote-branches.txt`](evidence/cleanup-remote-branches.txt).
Run from the main checkout in Git Bash:

```bash
# 1. Close the superseded PR (its tip is archive/ci/pin-ubuntu-24)
gh pr close 194 --comment "Superseded; tip preserved as tag archive/ci/pin-ubuntu-24."

# 2. Delete all 147 non-main remote branches (table below)
git push origin $(awk '{print ":refs/heads/"$1}' docs/audit/2026-12-06-production-readiness/evidence/cleanup-remote-branches.txt)
git fetch --prune origin

# 3. Keep the 222 MB of iOS evidence (Oct 2026), then remove the six worktrees.
#    All six are clean, and every HEAD is already contained in main.
mkdir -p ../_AgentArtifacts/superhabits/archived-worktree-evidence
mv ../_AgentWorktrees/superhabits/superhabits-overnight/.tmp-ios36423379932 ../_AgentArtifacts/superhabits/archived-worktree-evidence/
for w in android-cert audit-resolution overnight post-acceptance post-w17-correction reliability-recovery; do
  git worktree remove ../_AgentWorktrees/superhabits/superhabits-$w
done

# 4. Delete the six local branches. All are merged into main.
git branch -d audit/independent-audit-resolution audit/repository-remediation-20261114 \
  fix/post-acceptance-defects frontend-v3-post-w17-adversarial-correction \
  frontend-v3-post-w17-overnight-successor superhabits-reliability-recovery-successor

# 5. Keep the stash as a local tag, then drop it
git tag archive/stash-pre-recovery-local-changes 'stash@{0}' && git stash drop 'stash@{0}'
```

Kept on purpose:

- the 11 historical tags, including `audit/pre-recovery-f242787`;
- the 7 new `archive/*` tags.

## Remote branches

| Branch                                                               | Tip SHA        | PR          | Action                                                                     |
| -------------------------------------------------------------------- | -------------- | ----------- | -------------------------------------------------------------------------- |
| `audit/repository-remediation-20261114`                              | `5b4da3e2be9c` | #225 MERGED | delete (squash-merged)                                                     |
| `backup/pre-wipe-2026-10-15-super-habits-audit-pre-recovery-f242787` | `f242787a13dd` | noPR        | delete (same commit as tag `audit/pre-recovery-f242787`)                   |
| `chore/lint-staged-no-stash`                                         | `d8bb9b1fe3c6` | #276 MERGED | delete (squash-merged)                                                     |
| `chore/remove-stale-agent-evidence`                                  | `654be8c671d5` | #189 CLOSED | delete (tip kept as tag `archive/chore/remove-stale-agent-evidence`)       |
| `chore/retire-superhabits-vercel-project`                            | `fe93f7200f82` | #188 MERGED | delete (squash-merged)                                                     |
| `chore/runtime-advisories`                                           | `903ef2a5b94e` | #246 MERGED | delete (squash-merged)                                                     |
| `ci/pin-ubuntu-24`                                                   | `5abd49f479c1` | #194 OPEN   | delete (tip kept as tag `archive/ci/pin-ubuntu-24`)                        |
| `ci/pr-full-journeys`                                                | `7f20f539b2f5` | #312 MERGED | delete (squash-merged)                                                     |
| `ci/shard-main-e2e`                                                  | `ba345d53f99c` | #325 MERGED | delete (squash-merged)                                                     |
| `ci/shard-pr-feature-e2e`                                            | `ee3e4874aea6` | #318 MERGED | delete (squash-merged)                                                     |
| `docs/agent-handoff`                                                 | `446acd8ef323` | #307 MERGED | delete (squash-merged)                                                     |
| `docs/handoff-final`                                                 | `f1d1c9f7f778` | #327 MERGED | delete (squash-merged)                                                     |
| `docs/handoff-local-only-shipped`                                    | `1618aaaa3f26` | #309 MERGED | delete (squash-merged)                                                     |
| `feat/last-export-status`                                            | `00ba7b79361d` | #314 MERGED | delete (squash-merged)                                                     |
| `feat/local-only-mode`                                               | `61c9b819e2b6` | #308 MERGED | delete (squash-merged)                                                     |
| `fix/backup-goal-progress-range`                                     | `918774b49ae7` | #266 MERGED | delete (squash-merged)                                                     |
| `fix/backup-habit-identity`                                          | `964f1c532d77` | #257 MERGED | delete (squash-merged)                                                     |
| `fix/backup-saved-meal-nocase`                                       | `157bac3bbb1e` | #253 MERGED | delete (squash-merged)                                                     |
| `fix/calories-copy-day-future`                                       | `e41554945dc5` | #252 MERGED | delete (squash-merged)                                                     |
| `fix/calories-fractional-prefill`                                    | `acdb756fb4fb` | #259 MERGED | delete (squash-merged)                                                     |
| `fix/calories-pin-release`                                           | `dcd3a410e34a` | #258 MERGED | delete (squash-merged)                                                     |
| `fix/calories-quick-add-second-press`                                | `35ef13d3005d` | #324 MERGED | delete (squash-merged)                                                     |
| `fix/calories-reward-flake`                                          | `e0a70daa4528` | #220 MERGED | delete (squash-merged)                                                     |
| `fix/calories-shown-written-day`                                     | `b811bb029601` | #254 MERGED | delete (squash-merged)                                                     |
| `fix/command-parser-routing`                                         | `b1ad35b3eae4` | #249 MERGED | delete (squash-merged)                                                     |
| `fix/command-parser-wording`                                         | `1a68022f714a` | #250 MERGED | delete (squash-merged)                                                     |
| `fix/command-review-guards`                                          | `831ad96bdd15` | #251 MERGED | delete (squash-merged)                                                     |
| `fix/cross-spawn-advisory`                                           | `b6f82682eb23` | #306 MERGED | delete (squash-merged)                                                     |
| `fix/dailyplan-carry-draft`                                          | `dda04ec5fec9` | #238 MERGED | delete (squash-merged)                                                     |
| `fix/dailyplan-read-path`                                            | `635365a20ba6` | #217 MERGED | delete (squash-merged)                                                     |
| `fix/e2e-main-red-2`                                                 | `004d9614a55a` | #245 MERGED | delete (squash-merged)                                                     |
| `fix/e2e-p4-toggle-race`                                             | `055146d8b970` | #243 MERGED | delete (squash-merged)                                                     |
| `fix/goal-edit-flake`                                                | `bc34d777ceff` | #313 MERGED | delete (squash-merged)                                                     |
| `fix/goals-reconcile-on-real-move`                                   | `89c65d616ecd` | #265 MERGED | delete (squash-merged)                                                     |
| `fix/habit-undo-during-refresh`                                      | `e366feb8135b` | #323 MERGED | delete (squash-merged)                                                     |
| `fix/habits-audit-defects`                                           | `0d82a6300ba2` | #280 MERGED | delete (squash-merged)                                                     |
| `fix/habits-rule-history-noop`                                       | `7a58facf651f` | #256 MERGED | delete (squash-merged)                                                     |
| `fix/import-origin-owner-binding`                                    | `bd8c85d7fd06` | #229 MERGED | delete (squash-merged)                                                     |
| `fix/kbd-space-pickers`                                              | `630e18a7477b` | #223 MERGED | delete (squash-merged)                                                     |
| `fix/kbd-todo-checkbox`                                              | `8cc10a01e0ed` | #224 CLOSED | delete (tip kept as tag `archive/fix/kbd-todo-checkbox`)                   |
| `fix/kbd-weekly-review-focus`                                        | `edab1f816082` | #222 MERGED | delete (squash-merged)                                                     |
| `fix/legacy-v1-restore-transaction`                                  | `bebd180bbdc7` | #242 MERGED | delete (squash-merged)                                                     |
| `fix/linked-action-calorie-cap`                                      | `61db9fda859c` | #255 MERGED | delete (squash-merged)                                                     |
| `fix/linked-actions-produced-row-dedupe`                             | `0a2127039923` | #244 MERGED | delete (squash-merged)                                                     |
| `fix/local-only-no-sync-flush`                                       | `6b5f50162ba8` | #321 MERGED | delete (squash-merged)                                                     |
| `fix/main-red-rewards`                                               | `157dc63fc20c` | #281 MERGED | delete (squash-merged)                                                     |
| `fix/momentum-deleted-habit-history`                                 | `3ec208e5bc64` | #267 MERGED | delete (squash-merged)                                                     |
| `fix/momentum-source-cap-newest`                                     | `6b6c02553744` | #268 MERGED | delete (squash-merged)                                                     |
| `fix/nord-contrast-cg11`                                             | `1298d5108575` | #216 MERGED | delete (squash-merged)                                                     |
| `fix/notification-reminder-reconcile`                                | `7e322428df10` | #274 MERGED | delete (squash-merged)                                                     |
| `fix/p6-journey-local-only`                                          | `6097de279801` | #310 MERGED | delete (squash-merged)                                                     |
| `fix/pomodoro-queue-presets-duration`                                | `c8a13e046c12` | #248 MERGED | delete (squash-merged)                                                     |
| `fix/portable-reexport-origin`                                       | `cfdc858e95d7` | #227 MERGED | delete (squash-merged)                                                     |
| `fix/pwa-update-save-safety`                                         | `f94c88a1c7e8` | #294 MERGED | delete (squash-merged)                                                     |
| `fix/quickcapture-calorie-savedmeal`                                 | `a13f0a84b233` | #292 MERGED | delete (squash-merged)                                                     |
| `fix/recovery-rep-range`                                             | `d59d23189a1c` | #247 MERGED | delete (squash-merged)                                                     |
| `fix/reduced-motion-cg14`                                            | `1ea01a9c6198` | #218 MERGED | delete (squash-merged)                                                     |
| `fix/restore-invalid-habit-reminder-time`                            | `cf6551e2307f` | #275 MERGED | delete (squash-merged)                                                     |
| `fix/review-weekly-commitment-due`                                   | `49d15533b25f` | #264 MERGED | delete (squash-merged)                                                     |
| `fix/review-weekly-stale-decision`                                   | `7472f709cff6` | #263 MERGED | delete (squash-merged)                                                     |
| `fix/reward-key-upgrade-flake`                                       | `0c97e08ebc47` | #207 MERGED | delete (squash-merged)                                                     |
| `fix/rewards-award-source-dates`                                     | `64b94f69bc26` | #271 MERGED | delete (squash-merged)                                                     |
| `fix/rewards-backup-restore`                                         | `2ae3cfb21c46` | #278 MERGED | delete (squash-merged)                                                     |
| `fix/rewards-ledger-freeze`                                          | `bbe141b37b94` | #277 MERGED | delete (squash-merged)                                                     |
| `fix/settings-restore-theme-refresh`                                 | `92a5e36ddb83` | #272 MERGED | delete (squash-merged)                                                     |
| `fix/settings-retry-marker`                                          | `0727e27eb7d7` | #228 MERGED | delete (squash-merged)                                                     |
| `fix/settings-weekly-reminder-prefs`                                 | `b421d6c72fd8` | #239 MERGED | delete (squash-merged)                                                     |
| `fix/swipe-action-focus-inset`                                       | `adc7c4c42f4c` | #236 MERGED | delete (squash-merged)                                                     |
| `fix/theme-catalog-ids`                                              | `6f834fbb4c37` | #273 MERGED | delete (squash-merged)                                                     |
| `fix/todo-clear-instance-note`                                       | `2a5cfcd98112` | #234 MERGED | delete (squash-merged)                                                     |
| `fix/todo-notification-atomic-spawn`                                 | `c759ebb0148d` | #233 MERGED | delete (squash-merged)                                                     |
| `fix/todo-quick-add-glyph`                                           | `6a7eeb74a568` | #235 MERGED | delete (squash-merged)                                                     |
| `fix/todo-quick-add-keeps-new-text`                                  | `97ccb3a97ea0` | #326 MERGED | delete (squash-merged)                                                     |
| `fix/todo-recurrence-handled-coverage`                               | `87db76e9ee5d` | #231 MERGED | delete (squash-merged)                                                     |
| `fix/todo-series-edit-history`                                       | `078d9dd2c350` | #232 MERGED | delete (squash-merged)                                                     |
| `fix/todos-reopen-flake`                                             | `3598ab6a47e2` | #203 MERGED | delete (squash-merged)                                                     |
| `fix/todos-write-failure-main`                                       | `b5aba3b07c22` | #298 MERGED | delete (squash-merged)                                                     |
| `fix/web-console-warnings`                                           | `f56db6b4d693` | #311 MERGED | delete (squash-merged)                                                     |
| `fix/web-swipeable-native-driver`                                    | `b5a467895a03` | #320 MERGED | delete (squash-merged)                                                     |
| `fix/weekly-review-completed-candidates`                             | `3e668e19e143` | #240 MERGED | delete (squash-merged)                                                     |
| `fix/weekly-review-day-rollover`                                     | `75255201fc40` | #291 MERGED | delete (squash-merged)                                                     |
| `fix/weekly-review-midweek-habits`                                   | `b1a152d5e58b` | #270 MERGED | delete (squash-merged)                                                     |
| `fix/workout-audit-defects`                                          | `9210edbc432d` | #279 MERGED | delete (squash-merged)                                                     |
| `fix/workout-draft-units`                                            | `42e6daa0ccdc` | #286 MERGED | delete (squash-merged)                                                     |
| `fix/workout-late-xp`                                                | `77914540b0b5` | #283 MERGED | delete (squash-merged)                                                     |
| `fix/workout-progression-persist`                                    | `0735c363d7d5` | #322 MERGED | delete (squash-merged)                                                     |
| `fix/workout-stepper-wrap`                                           | `097a5738bf0a` | #237 MERGED | delete (squash-merged)                                                     |
| `fix/workout-text-import-limits`                                     | `32a5191f1713` | #241 MERGED | delete (squash-merged)                                                     |
| `fix/workout-xp-ledger-race`                                         | `336c01ad73da` | #317 MERGED | delete (squash-merged)                                                     |
| `fix/ws-advisory`                                                    | `87f9013e714a` | #316 MERGED | delete (squash-merged)                                                     |
| `infra/fix-runtime-advisories`                                       | `c0ba91abcaae` | #94 MERGED  | delete (squash-merged)                                                     |
| `integration/native-migration-campaign-b`                            | `95cda1576d8d` | #93 CLOSED  | delete (tip kept as tag `archive/integration/native-migration-campaign-b`) |
| `perf/habit-checkin-fast-feedback`                                   | `2c631b4ada51` | #315 MERGED | delete (squash-merged)                                                     |
| `perf/habit-uncheck-fast-feedback`                                   | `d2c9a9363b19` | #319 MERGED | delete (squash-merged)                                                     |
| `r5-handoff-dec4`                                                    | `0c00254dd718` | #330 MERGED | delete (squash-merged)                                                     |
| `r5-quickcap-reselect`                                               | `c010cca0af62` | #328 MERGED | delete (squash-merged)                                                     |
| `r5-unsaved-drafts`                                                  | `4aa720cf029d` | #329 MERGED | delete (squash-merged)                                                     |
| `rv/auth-isolation`                                                  | `7a6312d9db5b` | #285 MERGED | delete (squash-merged)                                                     |
| `rv/backup-safety`                                                   | `63ac953646cc` | #297 MERGED | delete (squash-merged)                                                     |
| `rv/calories-integrity`                                              | `60fe8519ab31` | #288 MERGED | delete (squash-merged)                                                     |
| `rv/command-date-drift-ship`                                         | `cddb45ca34f8` | #303 MERGED | delete (squash-merged)                                                     |
| `rv/command-project-color`                                           | `d41eeca77369` | #301 MERGED | delete (squash-merged)                                                     |
| `rv/command-write-integrity`                                         | `32d479e647e6` | #300 MERGED | delete (squash-merged)                                                     |
| `rv/goals-projects-integrity`                                        | `5a5f700a57cd` | #289 MERGED | delete (squash-merged)                                                     |
| `rv/health-progress-integrity`                                       | `34869d6d9d96` | #296 MERGED | delete (squash-merged)                                                     |
| `rv/migration-predeploy`                                             | `b109683ada38` | #282 MERGED | delete (squash-merged)                                                     |
| `rv/overview-zero-data-gate`                                         | `b12cc8e54ba9` | #302 MERGED | delete (squash-merged)                                                     |
| `rv/planning-integrity`                                              | `6377f2b86d1e` | #290 MERGED | delete (squash-merged)                                                     |
| `rv/projects-integrity`                                              | `fb81b6757f43` | #299 MERGED | delete (squash-merged)                                                     |
| `rv/pwa-update-safety`                                               | `48cf9c3b6d78` | #293 MERGED | delete (squash-merged)                                                     |
| `rv/quickcapture-health-audit`                                       | `548f4a4f13a2` | #287 MERGED | delete (squash-merged)                                                     |
| `rv/section-error-isolation-ship`                                    | `1169df02cc40` | #304 MERGED | delete (squash-merged)                                                     |
| `rv/settings-remote-unavailable-ship`                                | `02b3d891bf95` | #305 MERGED | delete (squash-merged)                                                     |
| `rv/sync-durability`                                                 | `429f08e8bae0` | #284 MERGED | delete (squash-merged)                                                     |
| `rv/todos-linked-integrity`                                          | `860ebe3abef2` | #295 MERGED | delete (squash-merged)                                                     |
| `test/audit-stream-planning-controls`                                | `b4efe4757534` | #230 MERGED | delete (squash-merged)                                                     |
| `test/daily-plan-backup-bounds`                                      | `834c4e9b332e` | #269 MERGED | delete (squash-merged)                                                     |
| `test/e2e-centred-column`                                            | `c2731a97e96a` | #260 MERGED | delete (squash-merged)                                                     |
| `test/e2e-opacity-ramp`                                              | `4100489d2863` | #262 MERGED | delete (squash-merged)                                                     |
| `test/e2e-pomo-committed-row`                                        | `03a727998806` | #261 MERGED | delete (squash-merged)                                                     |
| `test/projects-goals-lifecycle`                                      | `552aee87ce98` | #205 MERGED | delete (squash-merged)                                                     |
| `test/v2-keyboard-focus`                                             | `3929dab63174` | #213 MERGED | delete (squash-merged)                                                     |
| `test/v2-responsive-sweep`                                           | `ba82357f3a46` | #211 MERGED | delete (squash-merged)                                                     |
| `test/v2-surfaces-aa-sweep`                                          | `b58f35622381` | #209 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p12-todo`                                                     | `1ffc5e6e4ec1` | #184 CLOSED | delete (tip kept as tag `archive/ui/v2-p12-todo`)                          |
| `ui/v2-p13-habits`                                                   | `6dbd6dc2bf1b` | #193 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p14-focus`                                                    | `c6169c50e4fa` | #192 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p15-workout`                                                  | `36684dba0c2b` | #195 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p16-part2`                                                    | `d57156dc08be` | #197 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p16-session`                                                  | `ccff8811749b` | #196 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p17-calories`                                                 | `dffccdae8fba` | #198 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p18-settings`                                                 | `ec70dc94a675` | #200 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p19-command`                                                  | `f317fd235d67` | #201 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p20-gamification`                                             | `a845abf5c2db` | #202 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p21a-planning`                                                | `f36a6826d5be` | #199 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p21b-insights`                                                | `3845023840d4` | #204 MERGED | delete (squash-merged)                                                     |
| `ui/v2-p21c-themes`                                                  | `2c07d90799a2` | #208 MERGED | delete (squash-merged)                                                     |
| `ux/tier2-calories-health`                                           | `31175e63ba8a` | #212 MERGED | delete (squash-merged)                                                     |
| `ux/tier2-goals-projects`                                            | `f717ee7c7785` | #214 MERGED | delete (squash-merged)                                                     |
| `ux/tier2-planning-deletes`                                          | `b2f7b9158ecf` | #210 MERGED | delete (squash-merged)                                                     |
| `ux/tier2-silent-writes`                                             | `b13b8f191849` | #206 MERGED | delete (squash-merged)                                                     |
| `ux/tier2-workout`                                                   | `6ce081217814` | #215 MERGED | delete (squash-merged)                                                     |
| `ux/touch-targets-command`                                           | `e243eaa3ad73` | #221 MERGED | delete (squash-merged)                                                     |
| `ux/touch-targets-pomodoro`                                          | `09dd681b4a1c` | #219 MERGED | delete (squash-merged)                                                     |
| `ux/workout-delete-routine`                                          | `196a8d9d773c` | #226 MERGED | delete (squash-merged)                                                     |
| `wip/local-only-mode`                                                | `ae0d9d8ae2e3` | noPR        | delete (tip kept as tag `archive/wip/local-only-mode`)                     |
| `wip/web-console-warnings`                                           | `d65c6ec2eec4` | noPR        | delete (tip kept as tag `archive/wip/web-console-warnings`)                |
