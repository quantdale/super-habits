import { test, expect } from './fixtures';
import { clearDatabase } from './helpers/db';
import { goToTab, sectionTab, TAB_LABELS } from './helpers/navigation';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await goToTab(page, 'todos');
  await clearDatabase(page);
  await goToTab(page, 'todos');
});

test('revealed task row actions keep the whole keyboard outline inside the row clip', async ({
  page,
}) => {
  const panel = page.locator('#sh-section-panel-todos');
  await panel.getByPlaceholder('Add a task...', { exact: true }).fill('Focus ring review');
  await panel.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(panel.getByText('Focus ring review', { exact: true })).toBeVisible({
    timeout: 10_000,
  });

  for (const theme of ['light', 'dark'] as const) {
    const worldTheme = theme === 'dark' ? 'obsidian' : 'atelier';
    await page.evaluate(
      ({ mode, world }) => {
        localStorage.setItem('superhabits.theme.mode', mode);
        localStorage.setItem('superhabits.v3.worldTheme', world);
      },
      { mode: theme, world: worldTheme },
    );
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await sectionTab(page, TAB_LABELS.todos).click();
      await expect(panel).toBeVisible({ timeout: 15_000 });

      const menuTrigger = panel.getByRole('button', {
        name: 'Actions for Focus ring review',
        exact: true,
      });
      await menuTrigger.scrollIntoViewIfNeeded();
      await menuTrigger.click();

      for (const name of [
        'Focus on Focus ring review',
        'Delete Focus ring review',
        'Close task actions',
      ]) {
        const action = panel.getByRole('button', { name, exact: true });
        await expect(action).toBeVisible();
        await expect(action).toHaveAttribute('tabindex', '0');
        await page.keyboard.press('Shift');
        await action.focus();
        await expect(action).toBeFocused();
        await expect
          .poll(() => action.evaluate((node) => getComputedStyle(node).outlineStyle))
          .not.toBe('none');
        const ring = await action.evaluate((node) => {
          const style = getComputedStyle(node);
          const b = node.getBoundingClientRect();
          const thickness = Number.parseFloat(style.outlineWidth);
          const outside = Math.max(0, Number.parseFloat(style.outlineOffset) + thickness);
          const clipped: string[] = [];
          for (let parent = node.parentElement; parent; parent = parent.parentElement) {
            const s = getComputedStyle(parent);
            const p = parent.getBoundingClientRect();
            if (
              /hidden|clip/.test(s.overflowX) &&
              (b.left - outside < p.left - 1 || b.right + outside > p.right + 1)
            )
              clipped.push('horizontal');
            if (
              /hidden|clip/.test(s.overflowY) &&
              (b.top - outside < p.top - 1 || b.bottom + outside > p.bottom + 1)
            )
              clipped.push('vertical');
          }
          return { thickness, outside, clipped };
        });
        if (process.env.CX_UI_SHOTS) {
          await page.screenshot({
            path: `${process.env.CX_UI_SHOTS}/swipe-${theme}-${width}-${name.replace(/\s+/g, '-')}.png`,
          });
        }
        expect.soft(ring.thickness, `${theme} ${width} ${name}`).toBeGreaterThanOrEqual(1);
        expect.soft(ring.clipped, `${theme} ${width} ${name}: ${JSON.stringify(ring)}`).toEqual([]);
      }
    }
  }
});
