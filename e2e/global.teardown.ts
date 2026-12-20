async function globalTeardown() {
  // Reserved for future cleanup (e.g. clear shared state).
  // Currently a no-op — Playwright's webServer lifecycle manages scripts/serve-e2e.js.
}

export default globalTeardown;
