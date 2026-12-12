## Purpose

Define the Momentum Mosaic dedicated pages for Momentum, the approved simplified ChatGPT-style AI Assistant, 6-group Settings, secondary theme catalog adaptation, and Momentum Mosaic application icon replacement.

## ADDED Requirements

### Requirement: Simplified ChatGPT-style AI Assistant with prefill-only starter suggestions

The AI Assistant (`features/assistant/AssistantScreen.tsx`) SHALL render as a dedicated full-height conversation page without dashboard widgets, permanent statistics cards, gamification, or floating FAB overlays. Starter suggestions SHALL populate the message composer and focus input for review/editing and MUST NEVER automatically send a message or trigger an AI request on tap. All existing BYOM safeguards (off by default, `sessionStorage` default + opt-in `localStorage` with disclosure & Clear Key, HTTPS-only transport, 19 allowlisted tools, preview/confirm/batch/undo ledger, 8 validated inline cards, zero-leak portable export, Migration 29 local history) MUST remain intact.

#### Scenario: Tapping a starter suggestion prefills the composer without sending

- **WHEN** a user opens an empty AI Assistant conversation and taps a starter suggestion pill (e.g. "Plan my day")
- **THEN** the message composer is populated with that editable prompt text
- **AND** zero messages are appended and zero network requests are issued until the user explicitly clicks Send.

### Requirement: Dedicated Momentum page displays real product data only

Momentum (`features/gamification/`) SHALL render as a dedicated page with the yellow XP/Level hero, geometric hexagonal emblem, weekly XP chart, today-by-module breakdown, and real-data milestone cards derived exclusively from `gamification_events` and authoritative feature tables, using `core/ui/Text` everywhere and MUST NOT resurrect retired quests, streak freezes, or Momentum Garden loops.

#### Scenario: Momentum renders real user progress without fabricated metrics

- **WHEN** a user opens Momentum from any module
- **THEN** XP, level, streak, weekly bars, and unlocked milestones reflect real SQLite state with zero placeholder or retired-quest records.

### Requirement: Dedicated 6-group Settings, 12 adapted themes, and Momentum Mosaic app icons

Settings (`features/settings/`) SHALL render as a dedicated full page organized into Appearance & Themes (with visual 2-column swatch cards), Interaction & Module Preferences, AI Assistant Configuration, Portable Data Management, Privacy, and About. All 14 catalog `ThemeId`s SHALL pass `npm run validate:themes`, and all PWA and native placeholder icons SHALL be replaced with the owner-approved Momentum Mosaic geometric icon suite.

#### Scenario: User previews and switches themes in Settings without losing backup compatibility

- **WHEN** a user selects Light, Dark, System, or any of the 12 adapted catalog themes from the visual theme swatch cards
- **THEN** the theme updates immediately, persists across reload, and exports/imports cleanly via Portable Backup v3.
