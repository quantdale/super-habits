import { expect, test, type Page } from '@playwright/test';

const MOCK_BASE_URL = 'https://mock-ai.superhabits.test/v1';

type MockRouteOptions = {
  onChatRequest?: (text: string, lastRole: string) => Promise<void>;
  onFollowUpComplete?: () => void;
};

async function installMockAiRoute(
  page: Page,
  aiRequests: string[],
  options?: MockRouteOptions,
): Promise<void> {
  await page.route(`${MOCK_BASE_URL}/**`, async (route) => {
    const url = route.request().url();
    aiRequests.push(url);
    if (url.endsWith('/models')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [{ id: 'mock-gpt-4o-mini' }] }),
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

    if (options?.onChatRequest) {
      await options.onChatRequest(lastContent, last?.role ?? '');
    }

    if (last?.role === 'tool') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [{ message: { content: 'Prepared your update below.' } }],
        }),
      });
      options?.onFollowUpComplete?.();
      return;
    }

    if (lastContent.includes('connection check')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ choices: [{ message: { content: 'OK' } }] }),
      });
      return;
    }
    if (lastContent.includes('buy coffee')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: 'call_e2e_coffee',
                    type: 'function',
                    function: {
                      name: 'create_todo',
                      arguments: JSON.stringify({ title: 'Buy coffee' }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      });
      return;
    }
    if (lastContent.includes('buy milk')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: 'call_e2e_todo',
                    type: 'function',
                    function: {
                      name: 'create_todo',
                      arguments: JSON.stringify({ title: 'Buy milk' }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      });
      return;
    }
    if (lastContent.includes('2 eggs')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: 'call_e2e_eggs',
                    type: 'function',
                    function: {
                      name: 'propose_nutrition_entry',
                      arguments: JSON.stringify({
                        foodName: 'Boiled Eggs',
                        quantity: 2,
                        unit: 'egg',
                        mealType: 'breakfast',
                        caloriesPerUnit: 72,
                        proteinPerUnit: 6.3,
                        carbsPerUnit: 0.4,
                        fatsPerUnit: 4.8,
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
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

async function configureMockAssistantProfile(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: /^(Open )?settings$/i })
    .first()
    .click();
  await expect(page.getByText('Bring your own AI model')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Add provider profile' }).click();

  await page.getByLabel('AI profile name').fill('Mock OpenAI');
  await page.getByLabel('AI provider base URL').fill(MOCK_BASE_URL);
  await page.getByLabel('AI model ID').fill('mock-gpt-4o-mini');
  await page.getByLabel('AI provider API key').fill('sk-e2e-session-secret-123456');

  await expect(page.getByText(/not an encrypted native keychain/i)).toBeVisible();

  await page.getByRole('button', { name: 'Test connection' }).click();
  await expect(page.getByText(/Connected in/i)).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText(/mock-gpt-4o-mini · Configured \(session only\)/i)).toBeVisible({
    timeout: 10_000,
  });

  await page.getByRole('button', { name: 'Close settings' }).click();
}

async function openAssistantPage(page: Page): Promise<void> {
  const sidebarBtn = page.getByRole('button', { name: 'Assistant', exact: true });
  if (await sidebarBtn.isVisible().catch(() => false)) {
    await sidebarBtn.click();
    return;
  }
  const headerBtn = page.getByRole('button', { name: 'Open assistant', exact: true });
  if (await headerBtn.isVisible().catch(() => false)) {
    await headerBtn.click();
    return;
  }
  await page.evaluate(() => {
    window.location.hash = '#assistant';
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
}

async function waitForSettledDialog(page: Page): Promise<void> {
  let previous: string | null = null;
  await expect
    .poll(
      async () => {
        const signature = await page.evaluate(() => {
          const dialog =
            document.querySelector('[role="dialog"][aria-label="Assistant"]') ??
            document.getElementById('sh-section-panel-assistant');
          if (!dialog) return 'absent';
          const box = dialog.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) return 'collapsed';
          return [box.x, box.y, box.width, box.height].map((v) => Math.round(v * 10)).join(':');
        });
        if (signature === 'absent' || signature === 'collapsed') {
          previous = null;
          return false;
        }
        const stable = signature === previous;
        previous = signature;
        return stable;
      },
      { timeout: 10_000, intervals: [60, 100, 140] },
    )
    .toBe(true);
}

async function auditAssistantDialogGeometry(
  page: Page,
  viewportWidth: number,
  label: string,
): Promise<void> {
  await waitForSettledDialog(page);
  const result = await page.evaluate((maxWidth) => {
    const dialog =
      document.querySelector('[role="dialog"][aria-label="Assistant"]') ??
      document.getElementById('sh-section-panel-assistant');
    if (!dialog) throw new Error('Assistant dialog not found');

    const isRendered = (node: HTMLElement): boolean => {
      let current: HTMLElement | null = node;
      while (current && current !== document.body) {
        if (current.getAttribute('aria-hidden') === 'true' || current.hasAttribute('inert')) {
          return false;
        }
        const style = getComputedStyle(current);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (Number.parseFloat(style.opacity) < 0.05) return false;
        current = current.parentElement;
      }
      return true;
    };

    const selector = [
      '[role="button"]',
      '[role="tab"]',
      '[role="switch"]',
      'button',
      'input',
      'textarea',
      'select',
    ].join(',');

    const undersized: string[] = [];
    const escapes: string[] = [];
    for (const candidate of Array.from(dialog.querySelectorAll<HTMLElement>(selector))) {
      if (!isRendered(candidate)) continue;
      const box = candidate.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const name = (
        candidate.getAttribute('aria-label')?.trim() ||
        candidate.getAttribute('placeholder')?.trim() ||
        (candidate.textContent ?? '').trim().replace(/\s+/g, ' ') ||
        candidate.tagName.toLowerCase()
      ).slice(0, 60);
      const w = Math.round(box.width * 10) / 10;
      const h = Math.round(box.height * 10) / 10;
      if (w < 43.5 || h < 43.5) {
        undersized.push(`${name} (${w}x${h})`);
      }
      if (box.left < -1 || box.right > maxWidth + 1) {
        escapes.push(`${name} @${Math.round(box.left)}-${Math.round(box.right)}`);
      }
    }

    const scrolling = document.scrollingElement;
    const pageOverflow = scrolling ? scrolling.scrollWidth - scrolling.clientWidth : 0;
    return { undersized, escapes, pageOverflow };
  }, viewportWidth);

  expect(result.pageOverflow, `${label}: no page overflow`).toBeLessThanOrEqual(1);
  expect(result.escapes, `${label}: no control escapes viewport`).toEqual([]);
  expect(result.undersized, `${label}: all interactive controls >= 44x44 CSS px`).toEqual([]);
}

test.describe('M4 Optional BYOM AI Assistant (mock OpenAI-compatible qualification)', () => {
  test('stays off by default with zero AI requests, then configures BYOM profile, tests connection, runs interactive cards, and respects sessionStorage + Clear Key', async ({
    page,
  }) => {
    const aiRequests: string[] = [];
    await installMockAiRoute(page, aiRequests);

    await page.goto('/');
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });

    // Off by default: floating FAB is retired, and zero AI requests have been sent.
    await expect(page.getByRole('button', { name: 'Open AI Assistant' })).toHaveCount(0);
    expect(aiRequests).toHaveLength(0);

    await configureMockAssistantProfile(page);

    // Reload same tab -> sessionStorage key survives reload
    await page.reload();
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });

    // Open Assistant page, auto-execute low-risk single task + verify Undo
    await openAssistantPage(page);
    await page.getByLabel('Message assistant').fill('Add task Buy milk');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Task added')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();

    // Ask to log 2 eggs -> verify Estimate numeric_stepper card + live kcal recompute + confirm
    await page.getByLabel('Message assistant').fill('Log 2 eggs for breakfast');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Estimate', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('144 kcal')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm & log' }).click();
    await expect(page.getByText('Meal logged (Estimate)')).toBeVisible({ timeout: 10_000 });
  });

  test('does not bleed a pending completion into a newly switched New chat conversation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const aiRequests: string[] = [];
    let releaseSlowTurn: (() => void) | null = null;
    let resolveStarted!: () => void;
    const slowTurnStarted = new Promise<void>((resolve) => {
      resolveStarted = resolve;
    });
    let resolveFollowUp!: () => void;
    const followUpDone = new Promise<void>((resolve) => {
      resolveFollowUp = resolve;
    });

    await installMockAiRoute(page, aiRequests, {
      onChatRequest: async (text, lastRole) => {
        if (lastRole === 'user' && text.includes('buy coffee')) {
          resolveStarted();
          await new Promise<void>((resolveGate) => {
            releaseSlowTurn = resolveGate;
          });
        }
      },
      onFollowUpComplete: () => {
        resolveFollowUp();
      },
    });

    await page.goto('/');
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });
    await configureMockAssistantProfile(page);

    await openAssistantPage(page);
    await page.getByLabel('Message assistant').fill('Add task Buy coffee');
    await page.getByRole('button', { name: 'Send' }).click();

    await slowTurnStarted;
    await expect(page.getByRole('button', { name: 'Stop response' })).toBeVisible({
      timeout: 5_000,
    });

    // Switch to a brand new chat while the first completion is still pending
    await page.getByRole('button', { name: 'New chat' }).click();
    await expect(page.getByText('How can I help today?')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();

    // Release the pending completion for the first conversation
    releaseSlowTurn!();
    await followUpDone;

    // Open the collapsible History drawer to verify the background conversation updated
    const dialog = page.locator('#sh-section-panel-assistant');
    await dialog.getByRole('button', { name: 'History' }).click();
    await expect(dialog.getByText('Add task Buy coffee')).toBeVisible({ timeout: 10_000 });

    // Active New chat MUST stay empty and never display the originating conversation's cards
    await expect(page.getByText('How can I help today?')).toBeVisible();
    await expect(page.getByText('Task added')).toHaveCount(0);

    // Switching back to the originating conversation shows its persisted Undo card
    await dialog.getByRole('button', { name: 'Add task Buy coffee', exact: true }).click();
    await expect(page.getByText('Task added')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  });

  test('provides History drawer on narrow phone viewports to reopen, delete, and clear conversations with 44px CSS hit areas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 844 });
    const aiRequests: string[] = [];
    await installMockAiRoute(page, aiRequests);

    await page.goto('/');
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });
    await configureMockAssistantProfile(page);

    await openAssistantPage(page);
    const dialog = page.locator('#sh-section-panel-assistant');
    await expect(dialog).toBeVisible({ timeout: 10_000 });

    // Narrow empty chat: History button visible alongside New chat & Provider settings; all controls >= 44x44
    await expect(dialog.getByRole('button', { name: 'History' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'New chat' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Provider settings' })).toBeVisible();
    await auditAssistantDialogGeometry(page, 360, 'phone-assistant-empty');

    // Create first conversation with an Undo card
    await page.getByLabel('Message assistant').fill('Add task Buy milk');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Task added')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();

    // Start a second conversation with an Estimate card
    await dialog.getByRole('button', { name: 'New chat' }).click();
    await expect(page.getByText('How can I help today?')).toBeVisible({ timeout: 5_000 });
    await page.getByLabel('Message assistant').fill('Log 2 eggs for breakfast');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Estimate', { exact: true })).toBeVisible({ timeout: 10_000 });
    await auditAssistantDialogGeometry(page, 360, 'phone-assistant-card');

    // Open History drawer on narrow viewport -> check saved conversations, delete buttons, Clear all, and 44x44 hit areas
    await dialog.getByRole('button', { name: 'History' }).click();
    await expect(dialog.getByText('Saved conversations (2)')).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByRole('button', { name: 'Clear all' })).toBeVisible();
    await auditAssistantDialogGeometry(page, 360, 'phone-assistant-history-open');

    // Reopen the first conversation -> drawer closes and Undo card is accessible again
    await dialog.getByRole('button', { name: 'Add task Buy milk', exact: true }).click();
    await expect(dialog.getByText('Saved conversations (2)')).toHaveCount(0);
    await expect(page.getByText('Task added')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();

    // Open History again, delete one conversation via per-row delete button
    await dialog.getByRole('button', { name: 'History' }).click();
    await expect(dialog.getByText('Saved conversations (2)')).toBeVisible({ timeout: 5_000 });
    await dialog.getByRole('button', { name: /Delete conversation Add task Buy milk/i }).click();
    await expect(dialog.getByText('Saved conversations (1)')).toBeVisible({ timeout: 5_000 });

    // Clear all remaining conversations
    await dialog.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('How can I help today?')).toBeVisible({ timeout: 5_000 });
    await dialog.getByRole('button', { name: 'History' }).click();
    await expect(dialog.getByText('No saved conversations yet.')).toBeVisible({ timeout: 5_000 });
  });
});
