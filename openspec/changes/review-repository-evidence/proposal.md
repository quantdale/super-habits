# Repository evidence review — Living Sanctuary

**Findings only · 2026-12-15 · `21f17f77d6731b0d0ecf7ca8a0a6a2e5cd1ab9dd`**

## Why

The entry point changed more than the surrounding contracts did. An existing user can have valid records, settings, reminders and backups but no way to see or manage them from the current shell. Meanwhile many checks still exercise the previous app. This review separates the behavior of the mounted product from the capabilities that remain in source.

## What Changes

This change records **70 findings**: 28 product, 25 system and 17 assurance findings. It changes no product behavior, canonical requirement, deployment state or test. It does not authorize implementation or select any remedy. IDs identify related evidence, not 70 independent root causes or a delivery order.

| Register                                                      | Where to look                                                                                                                                            |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Product · P01–P28](product.md)                               | P01–09 recovery and record integrity; P10–16 Focus and training; P17–22 habits, tasks and Energy; P23–28 nutrition and rewards                           |
| [Systems · S01–S25](systems.md)                               | S01–08 navigation, accessibility and platform differences; S09–16 offline and capacity; S17–24 recovery, sync and retained automation; S25 native snooze |
| [Assurance · A01–A17](assurance.md)                           | A01–06 test failures and coverage; A07–13 optional backend and deployment; A14–17 tooling, contracts and operational guidance                            |
| [Coverage and validation](coverage.md)                        | Baseline, scope, query method, direct observations, contradictory evidence and untested environments                                                     |
| [OpenSpec evidence contract](specs/repository-review/spec.md) | What counts as evidence for this review; no product design                                                                                               |

### New Capabilities

None in the application. `repository-review` is a change-local evidence record.

### Modified Capabilities

None. Existing specs are evidence of expectations, not silently rewritten to match the implementation. Unresolved differences do not imply that all older features are intended to return.

## Impact

| Exposure                              | Evidence that matters most                                                                                                                                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loss of the only copy                 | **P01, A16**: the local-only recovery instructions depend on unreachable Settings. **P03**: trying the demo writes real data and can disqualify an import destination.                                                                                  |
| Loss of work or false history         | **P02, P10, P13**: the local browser lost a running timer on navigation, saved 25 minutes without a restart, and celebrated zero sets as a minute of training. **P12, P14, P23** trace further persistence mismatches.                                  |
| Misleading feedback                   | **P15, P18, P21, P26–28**: exercise guidance, actionable habits, daily counts, XP and achievements can contradict underlying facts.                                                                                                                     |
| Access and offline continuity         | **S01–04, S09**: an obstructed desktop rail, missing control semantics, failing contrast pairs, and automatic worker takeover were observed or measured.                                                                                                |
| Recovery under exceptional conditions | **S17–22, S25**: duplicate identity, post-commit failure, degraded sync hydration, interrupted automation and native scheduling have distinct failure boundaries. These are conditional or retained-path findings, not reports of production incidents. |
| Confidence in releases                | **A01–06, A11, A14**: failing gates coexist with green checks that cover different screens or schema contracts. The migration scaffold conflicts with the runtime's terminal version check.                                                             |

### Evidence key

- **Browser / run / probe / measurement:** observed on the local checkout or calculated from its actual values. A mixed heading identifies which parts were observed and which were inferred.
- **Trace:** the cited caller, branch and consumer establish the behavior without a device or live service. **Conditional:** a specific ordering, failure or dataset is necessary. **Known:** the repository already acknowledges at least part of the problem.
- **High:** potential loss/inaccuracy of durable work, blocked core access, material trust or release risk. **Medium:** scoped usability, efficiency, continuity or assurance impact. Severity describes consequences, not likelihood or an implementation priority. Some findings share causes.

No claim is made that inspecting a directory, passing a check, or reviewing this commit proves absence of further problems. The project remains parked; cloud enablement, deployment and store decisions are outside this review.
