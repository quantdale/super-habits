# Proposal: Momentum Mosaic Progress, Simplified AI Assistant, Settings, and Theme/Icon Rollout

## Why

The AI Assistant prototype scored 4/10 and requires replacement with an owner-approved simplified ChatGPT-style conversation page whose starter suggestions populate the composer without auto-sending. Momentum (9/10) and Settings (7/10) move out of modal drawers into dedicated full pages, the 12 secondary catalog themes adapt to Momentum Mosaic tokens, and the placeholder purple/blueprint icons are replaced with the owner-selected Momentum Mosaic app icon suite.

## What Changes

- **Modified Capabilities**:
  - `momentum-real-data-page`: Dedicated full Momentum page with yellow XP/Level hero, geometric hexagonal emblem, real-data-only milestones, weekly XP chart, and today-by-module progress (zero fabricated stats or retired RPG/quest/Garden systems; zero raw RN `Text`).
  - `simplified-ai-assistant-page`: Dedicated full-height ChatGPT-style conversation page replacing modal/FAB `GlobalAssistantHost.tsx`, with collapsible desktop history / mobile sheet, clean empty state, 6 editable starter suggestion pills that **populate the composer without auto-sending**, multiline composer + Send/Stop/Copy/Regenerate, restyled inline `AssistantCards.tsx`, and all BYOM safeguards preserved.
  - `settings-six-group-page`: Dedicated full Settings page with 6 practical groups and visual 2-column theme swatch cards.
  - `secondary-themes-and-app-icons`: Adapt remaining 12 catalog themes (`validate:themes` 100% pass) and roll out owner-selected Momentum Mosaic app icons across PWA and native manifests.

## Impact

- Rebuilds `features/gamification/`, `features/assistant/`, `features/settings/`, adapts `core/theme/themes/*.ts`, and replaces icon assets in `public/` and `assets/`.
