# Fresh-machine onboarding

This is the canonical bootstrap entry point for a new workstation or a fresh coding-agent environment. Complete this document before implementation work. The objective is a reproducible machine that can build, test, inspect, and operate this repository without rediscovering tooling mid-campaign.

## 1. Practical setup rule

Set up only the tools needed for your current task:

1. Confirm the repository/branch and fetch `origin/main` when starting fresh.
2. Read `AGENTS.md` (canonical philosophy and invariants) and `README.md`.
3. Install/verify the prerequisites needed for your scope and restore pinned dependencies from `package-lock.json`.
4. During isolated product discovery, iterate directly on the app without running exhaustive baseline suites or OpenSpec checks first; before integrating into `main` or hardening, run the relevant §6 verification commands. Record genuine environment blockers honestly rather than faking green.

Credentials, API keys, signing material, account logins, licensed assets, and other secrets are machine/user responsibilities. Never commit them.

## 2. Supported host and prerequisites

**Primary host:** Windows/Linux/macOS authoring; Android is a primary native test target and iOS requires macOS/Xcode.

**Required machine tools**

- Git
- Node.js >=22.22.1 <23
- npm >=10.9 <11
- Expo/React Native dependencies from `package-lock.json`
- Android Studio/SDK + ADB + compatible JDK for Android work
- Playwright Chromium for web/E2E

**Task-dependent / optional tools**

- Maestro for native journeys (`.maestro/`)
- Supabase CLI for schema/backend tasks
- macOS/Xcode for iOS
- Lighthouse for PWA/performance checks

## 3. Agent setup

- Load repository instructions before acting. Prefer committed repository state over chat history.
- Repository-local skills: `goal`, `db-and-sync-invariants`, `feature-module-pattern`, `rn-expo-conventions`, and the committed OpenSpec skills.
- Discover and use committed agent adapter/config directories in-place; do not duplicate them globally unless the harness cannot load repository-local configuration.
- Relevant committed agent surfaces: `.agent/`, `.agents/`, `.claude/`, `.codex/`, `.cursor/`, `.kimi*/`, `.opencode/`, `.maestro/`.
- MCP policy: Use committed `.mcp.json`: Playwright, Context7, GitHub, Fetch, Lighthouse, and Mobile Next MCP. Keep secrets in environment/provider auth only; use Mobile MCP for emulator/device automation instead of host mouse/keyboard control.
- Keep diagnostic/documentation MCPs narrow. An MCP does not grant architecture, publishing, production, or gate-bypass authority.
- Authenticate GitHub and coding-agent CLIs separately on the machine. Never store tokens in tracked files.

## 4. Bootstrap

```bash
npm ci
npx playwright install chromium
npm run dev:doctor
npm run doctor
```

The repo contains `.nvmrc`; honor it. Supabase is optional for local-first app work but required for tasks that explicitly touch backup/schema integration.

## 5. Editor/LSP baseline

Use the local TypeScript 5.9 service, ESLint, Expo/React Native types, and NativeWind awareness. Do not let a global TypeScript version override the repo pin.

The editor is optional; reliable language diagnostics are not.

## 6. Baseline verification

```bash
npm run qa:fast
npm run qa:integration
npm run openspec:validate
npm run qa:impact:validate
npm run build:e2e
npm run web:verify    # finite live-web verification; must exit by itself and free its port
npm run e2e:journeys:p0
```

A fresh machine is **development-ready** when all applicable non-external gates pass. Hardware/device/signing/account gates may remain explicitly blocked when repository state already classifies them that way.

## 7. Fresh-agent instruction

> Read `AGENTS.md` first for the **Product First, Engineering Second** philosophy and data/sync invariants, and use `ONBOARDING.md` to set up the prerequisites needed for your task. Move rapidly during isolated product discovery; run the applicable validation gates before integrating into `main` or claiming hardening pass, and report any genuine environment blockers honestly.
