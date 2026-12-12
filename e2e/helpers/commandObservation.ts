import { expect, type Page } from '@playwright/test';

function infoRowByLabel(page: Page, label: string) {
  return page
    .getByText(label, { exact: true })
    .locator("xpath=ancestor::*[contains(@class,'justify-between')][1]")
    .first();
}

export async function clickLabeledAction(page: Page, label: string) {
  await page.getByText(label, { exact: true }).locator('..').click({ force: true });
}

export async function openCommandScreen(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await page.getByRole('button', { name: 'Quick capture', exact: true }).click();
  await expect(page.getByText('Add something', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('button', { name: 'Describe it', exact: true }).click();

  // "Describe it" closes the quick-capture sheet and opens the command modal
  // in the same tick; the sheet's fade-out keeps both modals mounted for a few
  // hundred ms, so wait for the sheet to unmount before pinning the mode. The
  // same wait is applied in simulation/runner/actions.ts (c66ba18) and closing
  // this window prevents the command modal from re-rendering mid-interaction.
  await expect(page.getByText('Add something', { exact: true })).toHaveCount(0);

  // Internal Ask builds remember the last-used mode and may open in Auto.
  // Ordinary builds hide the mode toggle and show Create content directly.
  const createMode = page.getByRole('button', { name: 'Create', exact: true });
  if (await createMode.count()) {
    await expect(createMode).toBeVisible({ timeout: 15_000 });
    await createMode.click({ force: true });
  }
  await expect(page.locator('#command-input')).toBeVisible({ timeout: 15_000 });
}

export async function openSettingsScreen(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: /^(Open )?settings$/i })
    .first()
    .click();
  await expect(page.getByText('Theme and display', { exact: true })).toBeVisible();
}

export async function parseCommand(page: Page, rawText: string) {
  await page.locator('#command-input').fill(rawText);
  // Wait for the parse button to become enabled. The button is disabled until
  // the controlled input's text commits to React state (hasCommandText); a
  // force:true click on the still-disabled button silently no-ops and leaves
  // the command unparsed, so synchronize on the semantic enabled state.
  await expect(page.getByText('Parse command', { exact: true }).locator('..')).toBeEnabled();
  await clickLabeledAction(page, 'Parse command');
  await page.waitForFunction(
    () => {
      const bodyText = document.body?.innerText ?? '';
      return (
        bodyText.includes('Review before saving') ||
        bodyText.includes('Try rewording your command') ||
        bodyText.includes('Parse unavailable')
      );
    },
    { timeout: 15_000 },
  );
}

export async function fillById(page: Page, id: string, value: string) {
  await page.locator(`#${id}`).fill(value, { force: true });
}

export async function expectDraftOutcome(page: Page, status: 'ready' | 'needs_input') {
  await expect(page.getByText('Review before saving', { exact: true })).toBeVisible();
  await expect(page.getByText('Try rewording your command', { exact: true })).toHaveCount(0);
  await expect(infoRowByLabel(page, 'Parser status')).toContainText(status);

  if (status === 'ready') {
    await expect(page.getByText('Confirm and save', { exact: true })).toBeVisible();
    await expect(page.getByText('Needs input', { exact: true })).toHaveCount(0);
    return;
  }

  await expect(page.getByText('Needs input', { exact: true }).first()).toBeVisible();
}

export async function expectUnsupportedOutcome(page: Page) {
  await expect(page.getByText('Try rewording your command', { exact: true })).toBeVisible();
  await expect(page.getByText('Review before saving', { exact: true })).toHaveCount(0);
}

export async function expectWarningVisible(page: Page) {
  await expect(page.getByText('Warnings', { exact: true })).toBeVisible();
}

export async function expectPreviewRowContains(page: Page, label: string, value: string | RegExp) {
  await expect(infoRowByLabel(page, label)).toContainText(value);
}

export async function expectInternalMetadataHidden(page: Page) {
  await expect(page.getByText('Internal parser metadata', { exact: true })).toHaveCount(0);
}

export async function expectInternalMetadataVisible(page: Page) {
  await expect(page.getByText('Internal parser metadata', { exact: true })).toBeVisible();
}

export async function expectInternalMetadataRowContains(
  page: Page,
  label: string,
  value: string | RegExp,
) {
  await expect(infoRowByLabel(page, label)).toContainText(value);
}
