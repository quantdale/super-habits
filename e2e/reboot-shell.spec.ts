import { test, expect, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { sectionRail, sectionTab } from './helpers/navigation';

const settings = (page: Page) => page.getByRole('button', { name: 'Open settings', exact: true });
const themes = (page: Page) => page.getByRole('button', { name: 'Themes', exact: true });
const passport = (page: Page) => page.getByRole('button', { name: /^Open Passport/ });

// Use the actual viewport clipping the active panel rather than page.scrollY.
function canvas(page: Page) {
  return page.getByRole('tabpanel').locator('../..');
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await clearDatabase(page);
  await expect(sectionTab(page, 'Today')).toHaveAttribute('aria-selected', 'true');
});

test('mobile controls are named, unobstructed 44px targets outside the scroll viewport', async ({
  page,
}) => {
  for (const width of [360, 390, 430, 820]) {
    await page.setViewportSize({ width, height: 740 });
    const tabs = sectionRail(page).getByRole('tab');
    await expect(tabs).toHaveText(
      ['Today', 'Habits', 'Tasks', 'Focus', 'Workout', 'Nutrition'].map(
        (label) => new RegExp(`${label}$`),
      ),
    );
    for (const control of [
      ...(await tabs.all()),
      passport(page),
      themes(page),
      settings(page),
      page.getByRole('button', { name: 'Quick Add', exact: true }).first(),
    ]) {
      const bounds = await control.boundingBox();
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      await expect(control).toBeInViewport({ ratio: 1 });
      expect(
        await control.evaluate((el) => {
          const { left, top, width, height } = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
        }),
      ).toBe(true);
    }
    const content = await canvas(page).boundingBox();
    const dock = await sectionRail(page).boundingBox();
    expect(content!.y + content!.height).toBeLessThanOrEqual(dock!.y);
  }
});

test('switching and reselecting start at the top, Settings preserves the studio and scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 390 });
  const scroll = canvas(page);
  const scrollDown = async () => {
    await expect
      .poll(() => scroll.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(100);
    await scroll.evaluate((el) => {
      el.scrollTop = 100;
    });
    await expect(scroll).toHaveJSProperty('scrollTop', 100);
  };
  await scrollDown();
  await sectionTab(page, 'Today').click();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await scrollDown();
  await passport(page).click();
  await expect(page.getByRole('tabpanel', { name: 'Passport' })).toBeVisible();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await scrollDown();
  await settings(page).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings(page)).toBeFocused();
  await expect(page).toHaveURL(/#momentum$/);
  await expect(scroll).toHaveJSProperty('scrollTop', 100);
  await page.goBack();
  await expect(sectionTab(page, 'Today')).toHaveAttribute('aria-selected', 'true');
});

test('keyboard capture stays in one studio, keeps drafts and does not stack over another modal', async ({
  page,
}) => {
  await sectionTab(page, 'Tasks').click();
  await settings(page).focus();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Add to Your Day' });
  await expect(dialog.getByLabel('Task title')).toBeFocused();
  await dialog.getByLabel('Task title').fill('Capture draft');
  await page.keyboard.press('Escape');
  await expect(settings(page)).toBeFocused();
  await page.keyboard.press('Meta+k');
  await expect(dialog.getByLabel('Task title')).toHaveValue('Capture draft');
  await page.keyboard.press('Control+k');
  await expect(dialog).toBeHidden();
  await themes(page).click();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.getByRole('dialog', { name: 'Choose Your World' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(themes(page)).toBeFocused();
  await expect(sectionTab(page, 'Tasks')).toHaveAttribute('aria-selected', 'true');
});

test('all rail actions remain reachable on a short desktop, and the assistant deep link dismisses', async ({
  page,
}) => {
  await page.setViewportSize({ width: 980, height: 320 });
  await sectionTab(page, 'Today').focus();
  await page.keyboard.press('End');
  await expect(sectionTab(page, 'Passport')).toBeFocused();
  await expect(sectionTab(page, 'Passport')).toBeInViewport({ ratio: 1 });
  await settings(page).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(sectionTab(page, 'Passport')).toHaveAttribute('aria-selected', 'true');
  await page.goto('/#assistant');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(sectionRail(page)).toBeVisible();
});

test('browser Back dismisses Quick Add and Themes without leaving the studio', async ({ page }) => {
  await sectionTab(page, 'Tasks').click();
  const quick = page.getByRole('button', { name: 'Quick Add', exact: true });
  await quick.click();
  await expect(page.getByLabel('Task title', { exact: true })).toBeFocused();
  await page.goBack();
  await expect(quick).toBeFocused();
  await expect(page).toHaveURL(/#todos$/);
  await themes(page).click();
  await expect(page.getByRole('dialog', { name: 'Choose Your World' })).toBeVisible();
  await page.goBack();
  await expect(themes(page)).toBeFocused();
  await expect(page).toHaveURL(/#todos$/);
  await page.goBack();
  await expect(sectionTab(page, 'Today')).toHaveAttribute('aria-selected', 'true');
});

test('a reloaded Settings modal closes to its original studio', async ({ page }) => {
  await sectionTab(page, 'Habits').click();
  await settings(page).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sectionTab(page, 'Habits')).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/#habits$/);
});

test('short sheets scroll to the last action, keep invalid input and provide a reachable exit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 320 });
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Add to Your Day' });
  await dialog.getByRole('button', { name: 'Meal', exact: true }).click();
  await dialog.getByLabel('Meal name').fill('Breakfast');
  await dialog.getByLabel('Calories (kcal)').fill('0');
  await dialog.getByRole('button', { name: 'Capture', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Enter a valid calorie amount');
  await expect(dialog.getByLabel('Meal name')).toHaveValue('Breakfast');
  await dialog.getByRole('button', { name: 'Close Quick Add' }).click();
  await expect(dialog).toHaveCount(0);
});
