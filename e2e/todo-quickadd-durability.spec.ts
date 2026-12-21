import { test, expect, type Page } from './fixtures';
import { goToTab } from './helpers/navigation';
import { clearDatabase } from './helpers/db';
import { queryRows, returnToApp } from './helpers/dbHarness';

/**
 * Todo Quick Add remount durability (Quick-Add draft state loss).
 *
 * Contract: typing a new task into V2 `QuestBoardScreen`'s inline composer
 * (`Add a task...`) must not lose unsaved input or unmount its DOM node merely
 * because the underlying Todo list transitions between empty and populated.
 * Another surface (`Quick Add` modal) adds the first task while the inline
 * composer holds an unsaved draft.
 */

async function addTaskViaGlobalQuickAdd(page: Page, title: string) {
  await page.getByRole('button', { name: 'Quick Add', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add to Your Day' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await dialog.getByLabel('Task title').fill(title);
  await dialog.getByRole('button', { name: 'Capture', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });
}

async function deleteTodoViaUi(page: Page, title: string) {
  const panel = page.locator('#sh-section-panel-todos');
  await panel
    .getByRole('button', { name: `Actions for ${title}`, exact: true })
    .first()
    .click();
  await panel
    .getByRole('button', { name: `Delete ${title}`, exact: true })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Remove Task' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await dialog.getByRole('button', { name: 'Delete Task', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });
}

test.describe('Todos Quick Add durability', () => {
  test.beforeEach(async ({ page }) => {
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
  });

  test('keeps an in-progress draft and input identity across an empty→populated transition', async ({
    page,
  }) => {
    const panel = page.locator('#sh-section-panel-todos');
    const quickAdd = panel.getByPlaceholder('Add a task...', { exact: true });
    await expect(quickAdd).toHaveCount(1);
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();

    await quickAdd.click();
    await quickAdd.pressSequentially('Draft in pro');
    await expect(quickAdd).toHaveValue('Draft in pro');

    // Another surface adds the FIRST todo: empty becomes populated.
    await addTaskViaGlobalQuickAdd(page, 'First real task');
    await expect(panel.getByText('First real task', { exact: true })).toBeVisible({
      timeout: 10_000,
    });

    // The DRAFT survives the empty→populated transition in the single composer.
    await expect(quickAdd).toHaveCount(1);
    await expect(quickAdd).toHaveValue('Draft in pro');

    await quickAdd.click();
    await expect(quickAdd).toBeFocused();
    await quickAdd.press('Enter');

    await expect(panel.getByText('Draft in pro', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(quickAdd).toHaveCount(1);
    await expect(panel.getByText('Draft in pro', { exact: true })).toHaveCount(1);

    const rows = await queryRows(page, `SELECT title FROM todos WHERE deleted_at IS NULL`);
    expect(rows.map((r) => r.title).sort()).toEqual(['Draft in pro', 'First real task']);
    const outbox = await queryRows(
      page,
      `SELECT operation FROM sync_outbox WHERE entity = 'todos'`,
    );
    expect(outbox).toHaveLength(2);
    expect(outbox.every((r) => r.operation === 'create')).toBe(true);
    await returnToApp(page);
  });

  test('keeps the draft across a populated→empty transition', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    await addTaskViaGlobalQuickAdd(page, 'Only task');
    await expect(panel.getByText('Only task', { exact: true })).toBeVisible({ timeout: 10_000 });

    const quickAdd = panel.getByPlaceholder('Add a task...', { exact: true });
    await quickAdd.click();
    await quickAdd.pressSequentially('Survivor draft');
    await expect(quickAdd).toHaveValue('Survivor draft');

    // Delete the only todo: populated becomes empty.
    await deleteTodoViaUi(page, 'Only task');
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();

    // Draft survives the populated→empty transition; still a single control.
    await expect(quickAdd).toHaveCount(1);
    await expect(quickAdd).toHaveValue('Survivor draft');

    // It still submits to exactly one todo.
    await quickAdd.click();
    await quickAdd.press('Enter');
    await expect(panel.getByText('Survivor draft', { exact: true })).toHaveCount(1);
    const rows = await queryRows(page, `SELECT title FROM todos WHERE deleted_at IS NULL`);
    expect(rows.map((r) => r.title)).toEqual(['Survivor draft']);
    await returnToApp(page);
  });

  test('keeps the input NODE across an empty→populated transition', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    const quickAdd = panel.getByPlaceholder('Add a task...', { exact: true });
    await expect(quickAdd).toHaveCount(1);
    await expect(panel.getByText('Crisp & clear!', { exact: true })).toBeVisible();

    // Tag the live DOM node so any remount is detected.
    await quickAdd.evaluate((el) => ((el as unknown as Record<string, unknown>).__nodeTag = 'A'));
    await quickAdd.click();
    await quickAdd.pressSequentially('Draft in pro');
    await expect(quickAdd).toHaveValue('Draft in pro');
    await expect(quickAdd).toBeFocused();

    await addTaskViaGlobalQuickAdd(page, 'First real task');
    await expect(panel.getByText('First real task', { exact: true })).toBeVisible({
      timeout: 10_000,
    });

    await expect(quickAdd).toHaveCount(1);
    await expect(quickAdd).toHaveValue('Draft in pro');
    const survivedWithIdentity = await quickAdd.evaluate(
      (el) => (el as unknown as Record<string, unknown>).__nodeTag === 'A',
    );
    expect(survivedWithIdentity).toBe(true);

    await quickAdd.click();
    await quickAdd.press('Enter');
    await expect(panel.getByText('Draft in pro', { exact: true })).toBeVisible({ timeout: 10_000 });
    const rows = await queryRows(page, `SELECT title FROM todos WHERE deleted_at IS NULL`);
    expect(rows.map((r) => r.title).sort()).toEqual(['Draft in pro', 'First real task']);
    await returnToApp(page);
  });

  test('keeps the empty state scrollable on a landscape phone viewport', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await goToTab(page, 'todos');
    await clearDatabase(page);
    await goToTab(page, 'todos');
    const panel = page.locator('#sh-section-panel-todos');
    const emptyHeading = panel.getByText('Crisp & clear!', { exact: true });
    await expect(emptyHeading).toBeVisible();
    await expect(panel.getByPlaceholder('Add a task...', { exact: true })).toHaveCount(1);

    const reach = await emptyHeading.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      let scrollableAncestor = false;
      let node: HTMLElement | null = el.parentElement;
      while (node) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) {
          scrollableAncestor = true;
          break;
        }
        node = node.parentElement;
      }
      return {
        bottom: Math.round(rect.bottom),
        viewportHeight: window.innerHeight,
        scrollableAncestor,
      };
    });

    expect(reach.scrollableAncestor || reach.bottom <= reach.viewportHeight).toBe(true);
    if (!reach.scrollableAncestor) {
      expect(reach.bottom).toBeLessThanOrEqual(reach.viewportHeight);
    }
  });

  test('reload clears the draft — an app restart is not an in-screen remount', async ({ page }) => {
    const panel = page.locator('#sh-section-panel-todos');
    const quickAdd = panel.getByPlaceholder('Add a task...', { exact: true });
    await quickAdd.click();
    await quickAdd.pressSequentially('Ephemeral draft');
    await expect(quickAdd).toHaveValue('Ephemeral draft');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await goToTab(page, 'todos');
    await expect(panel.getByPlaceholder('Add a task...', { exact: true })).toHaveValue('');
  });
});
