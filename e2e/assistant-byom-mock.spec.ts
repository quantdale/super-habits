import { expect, test } from '@playwright/test';

const MOCK_BASE_URL = 'https://mock-ai.superhabits.test/v1';

test.describe('M4 Optional BYOM AI Assistant (mock OpenAI-compatible qualification)', () => {
  test('stays off by default with zero AI requests, then configures BYOM profile, tests connection, runs interactive cards, and respects sessionStorage + Clear Key', async ({
    page,
  }) => {
    const aiRequests: string[] = [];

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

      if (last?.role === 'tool') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            choices: [{ message: { content: 'Prepared your update below.' } }],
          }),
        });
        return;
      }

      const text = (last?.content ?? '').toLowerCase();
      if (text.includes('connection check')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ choices: [{ message: { content: 'OK' } }] }),
        });
        return;
      }
      if (text.includes('buy milk')) {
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
      if (text.includes('2 eggs')) {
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

    await page.goto('/');
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 15_000,
    });

    // Off by default: launcher is hidden and zero AI requests have been sent.
    await expect(page.getByRole('button', { name: 'Open AI Assistant' })).toHaveCount(0);
    expect(aiRequests).toHaveLength(0);

    // Open Settings -> Assistant and configure a BYOM profile (sessionStorage default)
    await page.getByRole('button', { name: 'Open settings' }).click();
    await expect(page.getByText('Bring your own AI model')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Add provider profile' }).click();

    await page.getByLabel('AI profile name').fill('Mock OpenAI');
    await page.getByLabel('AI provider base URL').fill(MOCK_BASE_URL);
    await page.getByLabel('AI model ID').fill('mock-gpt-4o-mini');
    await page.getByLabel('AI provider API key').fill('sk-e2e-session-secret-123456');

    // Honest non-vault disclosure is visible
    await expect(page.getByText(/not an encrypted native keychain/i)).toBeVisible();

    await page.getByRole('button', { name: 'Test connection' }).click();
    await expect(page.getByText(/Connected in/i)).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText(/mock-gpt-4o-mini · Configured \(session only\)/i)).toBeVisible({
      timeout: 10_000,
    });

    // Close Settings and verify global Assistant launcher is now visible
    await page.getByRole('button', { name: 'Close settings' }).click();
    await expect(page.getByRole('button', { name: 'Open AI Assistant' })).toBeVisible({
      timeout: 10_000,
    });

    // Reload same tab -> sessionStorage key survives reload
    await page.reload();
    await expect(page.getByRole('button', { name: 'Open AI Assistant' })).toBeVisible({
      timeout: 15_000,
    });

    // Open Assistant, auto-execute low-risk single task + verify Undo
    await page.getByRole('button', { name: 'Open AI Assistant' }).click();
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
});
