# Tasks: Momentum Mosaic Progress, AI Assistant, Settings, and Theme/Icon Rollout

## 1. Momentum, AI Assistant & Settings Pages

- [ ] 1.1 Rebuild `features/gamification/` into the dedicated Momentum page with real-data milestones, `core/ui/Text` everywhere, and Reanimated `RewardCelebrationOverlay`.
- [ ] 1.2 Replace modal/FAB `GlobalAssistantHost.tsx` with dedicated ChatGPT-style `AssistantScreen.tsx` enforcing prefill-only editable starter suggestions, multiline composer, Send/Stop/Copy/Regenerate, and restyled inline `AssistantCards.tsx`.
- [ ] 1.3 Rebuild `features/settings/` into the dedicated 6-group Settings page with visual 2-column theme swatch cards.

## 2. Secondary Themes, App Icons & M4 Visual Gate

- [ ] 2.1 Adapt all 12 secondary catalog themes to Momentum Mosaic tokens (`npm run validate:themes` 100% green) and roll out the owner-selected Momentum Mosaic app icon suite across `public/` and `assets/`.
- [ ] 2.2 Capture M4 intermediate visual comparison screenshots (`320/390/1440px`, dark/light), run green PR CI, exact-head Codex review, and merge to `main`.
