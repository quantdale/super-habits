## Purpose

Define the final cleanup, strengthened session/device qualification, Linux CI visual baseline refresh, and isolated preview delivery requirements for the Momentum Mosaic reboot.

## ADDED Requirements

### Requirement: Dead legacy command subsystem is cleanly retired without behavioral loss

`features/command/` (9 files) and its 16 legacy-only tests SHALL be removed after relocating `FocusStartResult`, with zero broken imports, zero regression to AI Assistant focus execution, and complete documentation in `docs/design/momentum-mosaic/retirement-ledger.md`.

#### Scenario: Build, typecheck, and AI focus execution succeed after removing features/command

- **WHEN** `features/command/` is deleted and `npm run qa:fast && npm test` runs
- **THEN** typecheck, lint, unit tests, integration tests, and AI focus-start flows pass with zero failures.

### Requirement: Strengthened session, narrow-mobile, and backup lifecycle qualification passes

The qualification suite SHALL explicitly verify active Focus and Workout cross-module navigation, reload/interruption restoration, simultaneous Focus+Workout behavior where supported, browser Back/Forward and direct `#hash` deep-link startup across all 9 pages without OPFS lock errors, 320px–1440px responsive layouts, Assistant prefill-only starter suggestions, and saved theme + Portable Backup v3 preservation. Linux visual goldens MUST be refreshed solely from reviewed CI artifacts, and preview delivery MUST target existing Vercel project `super-habits` without promoting production.

#### Scenario: Strengthened lifecycle and 320px matrix passes with zero retry-only passes

- **WHEN** the full qualification suite runs against the hermetic static export
- **THEN** all functional, session, 320px/390px/1440px, accessibility, PWA, and backup checks pass with zero console errors and zero retry-only passes.
