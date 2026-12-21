import { expect, test, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';

const MOCK_BASE_URL = 'https://mock-ai.superhabits.test/v1';

async function installMockAiRoute(page: Page, aiRequests: string[]): Promise<void> {
  await page.route(`${MOCK_BASE_URL}/**`, async (route) => {
    const url = route.request().url();
    aiRequests.push(url);
    if (url.endsWith('/models')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [{ id: 'mock-gpt-4o-mini' }, { id: 'mock-gpt-4.1-mini' }],
        }),
      });
      return;
    }

    const raw = route.request().postData() ?? '{}';
    const parsed = JSON.parse(raw) as {
      messages?: { role: string; content?: string }[];
    };
    const msgs = parsed.messages ?? [];
    const last = msgs[msgs.length - 1];
    const lastContent = (last?.content ?? '').toLowerCase();

    if (lastContent.includes('connection check')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ choices: [{ message: { content: 'OK' } }] }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ choices: [{ message: { content: 'Mock reply.' } }] }),
    });
  });
}

async function openAssistantSettings(page: Page) {
  const panel = page.locator('#sh-section-panel-settings');
  if (!(await panel.isVisible().catch(() => false))) {
    await page
      .getByRole('button', { name: /^(Open )?settings$/i })
      .first()
      .click();
    await expect(panel).toBeVisible({ timeout: 15_000 });
  }
  const heading = panel.getByText('Bring your own AI model', { exact: true });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible({ timeout: 10_000 });
  return panel;
}

test.describe('M4 Optional BYOM AI Assistant (Settings BYOM runtime & mock provider)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await clearDatabase(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('stays off by default with zero AI requests, discovers /models, tests connection, persists sessionStorage key across reload, and respects Clear Key', async ({
    page,
  }) => {
    const aiRequests: string[] = [];
    await installMockAiRoute(page, aiRequests);

    // Off by default: floating FAB is retired and zero AI network requests fire.
    await expect(page.getByRole('button', { name: 'Open AI Assistant' })).toHaveCount(0);
    expect(aiRequests).toHaveLength(0);

    const panel = await openAssistantSettings(page);
    await expect(
      panel.getByText('Off by default (zero AI network requests)', { exact: true }),
    ).toBeVisible();

    // Open profile form, discover models via /models, pick a model chip, and test connection.
    await panel.getByRole('button', { name: 'Add provider profile', exact: true }).click();
    await panel.getByLabel('AI profile name').fill('Mock OpenAI');
    await panel.getByLabel('AI provider base URL').fill(MOCK_BASE_URL);
    await panel.getByLabel('AI provider API key').fill('sk-e2e-session-secret-123456');

    await expect(panel.getByText(/not an encrypted native keychain/i)).toBeVisible();

    await panel.getByRole('button', { name: 'Fetch models', exact: true }).click();
    await expect(panel.getByText('Loaded 2 models from provider.', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await panel.getByRole('button', { name: 'mock-gpt-4.1-mini', exact: true }).click();
    await expect(panel.getByLabel('AI model ID')).toHaveValue('mock-gpt-4.1-mini');

    await panel.getByRole('button', { name: 'Test connection', exact: true }).click();
    await expect(panel.getByText(/Connected in \d+ms/i)).toBeVisible({ timeout: 10_000 });
    expect(aiRequests.some((u) => u.endsWith('/models'))).toBe(true);
    expect(aiRequests.some((u) => u.endsWith('/chat/completions'))).toBe(true);

    await panel.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(
      panel.getByText('mock-gpt-4.1-mini · Configured (session only)', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      panel.getByText('Active: Mock OpenAI · mock-gpt-4.1-mini', { exact: true }),
    ).toBeVisible();

    // Credential storage contract: sessionStorage holds the key, localStorage does NOT,
    // and SQLite app_meta stores only non-secret profile metadata.
    const storageCheck = await page.evaluate(() => {
      const sessionKeys = Object.keys(window.sessionStorage).filter((k) =>
        k.startsWith('superhabits.ai.sessionKey.'),
      );
      const localKeys = Object.keys(window.localStorage).filter((k) =>
        k.startsWith('superhabits.ai.browserKey.'),
      );
      return { sessionCount: sessionKeys.length, localCount: localKeys.length };
    });
    expect(storageCheck).toEqual({ sessionCount: 1, localCount: 0 });

    // Same-tab reload preserves both SQLite profile metadata and sessionStorage key.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });
    const reloadedPanel = await openAssistantSettings(page);
    await expect(
      reloadedPanel.getByText('Active: Mock OpenAI · mock-gpt-4.1-mini', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      reloadedPanel.getByText('mock-gpt-4.1-mini · Configured (session only)', { exact: true }),
    ).toBeVisible();

    // Clear key wipes browser storage immediately without deleting the profile.
    await reloadedPanel.getByRole('button', { name: 'Clear key', exact: true }).click();
    await expect(
      reloadedPanel.getByText('API key cleared from browser storage.', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      reloadedPanel.getByText('mock-gpt-4.1-mini · Not set', { exact: true }),
    ).toBeVisible();

    const afterClear = await page.evaluate(() => ({
      sessionCount: Object.keys(window.sessionStorage).filter((k) =>
        k.startsWith('superhabits.ai.sessionKey.'),
      ).length,
      localCount: Object.keys(window.localStorage).filter((k) =>
        k.startsWith('superhabits.ai.browserKey.'),
      ).length,
    }));
    expect(afterClear).toEqual({ sessionCount: 0, localCount: 0 });

    // Row oracle: API key never touched SQLite app_meta.
    const metaRows = await queryRows(
      page,
      `SELECT value FROM app_meta WHERE key = 'assistant.profiles.v1'`,
    );
    expect(metaRows).toHaveLength(1);
    expect(String(metaRows[0]?.value ?? '')).toContain('Mock OpenAI');
    expect(String(metaRows[0]?.value ?? '')).not.toContain('sk-e2e-session-secret-123456');
    await returnToApp(page);
  });

  test('edits, toggles active state, removes provider profile, and blocks non-HTTPS / loopback URLs', async ({
    page,
  }) => {
    const aiRequests: string[] = [];
    await installMockAiRoute(page, aiRequests);

    const panel = await openAssistantSettings(page);
    await panel.getByRole('button', { name: 'Add provider profile', exact: true }).click();

    // Non-HTTPS loopback / local URLs and embedded credentials are rejected before any request.
    await panel.getByLabel('AI profile name').fill('Local Loopback');
    await panel.getByLabel('AI provider base URL').fill('http://127.0.0.1:11434/v1');
    await panel.getByLabel('AI model ID').fill('llama3');
    await panel.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(panel.getByText(/Provider base URL must use HTTPS \(https:\/\/\)/i)).toBeVisible();
    expect(aiRequests).toHaveLength(0);

    await panel.getByLabel('AI provider base URL').fill('http://localhost:8080/v1');
    await panel.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(panel.getByText(/Provider base URL must use HTTPS \(https:\/\/\)/i)).toBeVisible();

    await panel
      .getByLabel('AI provider base URL')
      .fill('https://user:pass@mock-ai.superhabits.test/v1');
    await panel.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(panel.getByText(/Do not embed credentials inside the base URL/i)).toBeVisible();

    // Save a valid HTTPS profile, then edit, turn off / reactivate, and remove it.
    await panel.getByLabel('AI profile name').fill('Primary Mock');
    await panel.getByLabel('AI provider base URL').fill(MOCK_BASE_URL);
    await panel.getByLabel('AI model ID').fill('mock-gpt-4o-mini');
    await panel.getByLabel('AI provider API key').fill('sk-e2e-edit-secret-999999');
    await panel.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(panel.getByText('Primary Mock (Active)', { exact: true })).toBeVisible({
      timeout: 10_000,
    });

    // Turn off -> returns to Off status, Set active -> restores Active status.
    await panel.getByRole('button', { name: 'Turn off', exact: true }).click();
    await expect(
      panel.getByText('Off by default (zero AI network requests)', { exact: true }),
    ).toBeVisible();
    await panel.getByRole('button', { name: 'Set active', exact: true }).click();
    await expect(panel.getByText('Primary Mock (Active)', { exact: true })).toBeVisible();

    // Edit profile name & model without re-entering API key -> preserves existing session key.
    await panel.getByRole('button', { name: 'Edit', exact: true }).click();
    await panel.getByLabel('AI profile name').fill('Renamed Mock');
    await panel.getByLabel('AI model ID').fill('mock-gpt-4.1-mini');
    await panel.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(panel.getByText('Renamed Mock (Active)', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      panel.getByText('mock-gpt-4.1-mini · Configured (session only)', { exact: true }),
    ).toBeVisible();

    // Remove profile -> returns to clean Off state and wipes stored key.
    await panel.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(panel.getByText('Profile removed.', { exact: true })).toBeVisible();
    await expect(
      panel.getByText('Off by default (zero AI network requests)', { exact: true }),
    ).toBeVisible();
    await expect(panel.getByText('Renamed Mock (Active)', { exact: true })).toHaveCount(0);
  });

  test('renders BYOM Assistant settings cleanly on narrow 360px phone viewport with zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });

    const panel = await openAssistantSettings(page);
    await panel.getByRole('button', { name: 'Add provider profile', exact: true }).click();
    await expect(panel.getByLabel('AI profile name')).toBeVisible({ timeout: 10_000 });
    await expect(panel.getByRole('button', { name: 'Fetch models', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Test connection', exact: true })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Save profile', exact: true })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, '360px Settings BYOM Assistant: zero horizontal overflow').toBeLessThanOrEqual(
      1,
    );
  });
});
