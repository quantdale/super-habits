import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, sectionTab, TAB_LABELS } from './helpers/navigation';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await goToTab(page, 'todos');
  await clearDatabase(page);
  await goToTab(page, 'todos');
});

test('inline task add control stays centred and meets hit-area bounds across viewports and themes', async ({
  page,
}) => {
  for (const theme of ['light', 'dark'] as const) {
    const worldTheme = theme === 'dark' ? 'obsidian' : 'atelier';
    await page.evaluate(
      ({ mode, world }) => {
        localStorage.setItem('superhabits.theme.mode', mode);
        localStorage.setItem('superhabits.v3.worldTheme', world);
      },
      { mode: theme, world: worldTheme },
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await sectionTab(page, TAB_LABELS.todos).click();
    const panel = page.locator('#sh-section-panel-todos');
    await expect(panel).toBeVisible({ timeout: 15_000 });

    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const input = panel.getByPlaceholder('Add a task...', { exact: true });
      for (const title of ['', 'A centred add control']) {
        await input.fill(title);
        const action = title
          ? panel.getByRole('button', { name: 'Add', exact: true })
          : panel.getByRole('button', { name: 'Toggle task options', exact: true });
        await expect(action).toBeVisible();
        await expect(action).toBeEnabled();
        await expect(action).toHaveAttribute('tabindex', '0');

        const geometry = await action.evaluate((node) => {
          const box = node.getBoundingClientRect();
          const content = (node.firstElementChild as HTMLElement | null) ?? node;
          const contentBox = content.getBoundingClientRect();
          return {
            width: Math.round(box.width * 100) / 100,
            height: Math.round(box.height * 100) / 100,
            dx: Math.abs(contentBox.x + contentBox.width / 2 - (box.x + box.width / 2)),
            dy: Math.abs(contentBox.y + contentBox.height / 2 - (box.y + box.height / 2)),
          };
        });
        const label = `${theme} ${width} ${title ? 'add' : 'options'}: ${JSON.stringify(geometry)}`;
        expect.soft(geometry.width, label).toBeGreaterThanOrEqual(44);
        expect.soft(geometry.height, label).toBeGreaterThanOrEqual(44);
        expect.soft(geometry.dx, label).toBeLessThanOrEqual(2);
        expect.soft(geometry.dy, label).toBeLessThanOrEqual(2);
        if (title && process.env.CX_UI_SHOTS) {
          await page.screenshot({ path: `${process.env.CX_UI_SHOTS}/add-${theme}-${width}.png` });
        }
      }
    }
  }
});
