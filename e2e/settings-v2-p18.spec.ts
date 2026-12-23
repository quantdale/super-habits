import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { clearDatabase } from './helpers/db';
import { openSettingsScreen } from './helpers/commandObservation';
import { switchSection } from './helpers/oracles';

/**
 * P18 (Playful Momentum) Settings grammar — rendered assertions.
 *
 * Pins the *structural* promises of §7 Settings that the W13 value-authority
 * specs do not cover:
 *
 * - group titles are `titleMd` (18px) bold, above the rows they name;
 * - theme choices are `OptionRow`s (role `radio`) whose trailing slot is a
 *   live preview painted from the *previewed* theme's own tokens;
 * - the Haptics and Reward sounds preferences are each one `role="switch"`
 *   whose `aria-checked` states the stored choice;
 * - the new surfaces fit 360, 375 and 390 without horizontal overflow, and
 *   every interactive control clears the 44pt target;
 * - nothing regressed the strings the other specs assert (`Theme and display`,
 *   `Current appearance`, `Day theme`, `Night theme`, `Effective motion`,
 *   `Haptics`, `Reward sounds`).
 *
 * These are DOM assertions (not snapshots): W15 owns curated goldens.
 */

const VIEWPORTS = [
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
];

async function openSettings(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await clearDatabase(page);
  await openSettingsScreen(page);
  const dismiss = page.getByText('Not now', { exact: true });
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click();
  return page.locator('#sh-section-panel-settings');
}

async function openThemePicker(page: Page, dialog: Locator) {
  const trigger = dialog.getByRole('button', { name: /Open theme picker/i });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  await expect(page.getByText('Choose theme', { exact: true })).toBeVisible();
  return page.getByRole('dialog').last();
}

/** Resolved style probe for an element matched by text. */
async function textStyle(page: Page, text: string) {
  return page
    .getByText(text, { exact: true })
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        fontSize: parseFloat(cs.fontSize),
        fontWeight: parseInt(cs.fontWeight, 10) || 400,
        fontFamily: cs.fontFamily,
      };
    });
}

test.describe('P18 Settings grammar', () => {
  test('group titles are bold titleMd and carry no narration subtitle', async ({ page }) => {
    const dialog = await openSettings(page);

    for (const title of ['Theme and display', 'Motion', 'Reward feedback']) {
      const style = await textStyle(page, title);
      expect(style.fontSize, `${title}: titleMd is 18px`).toBeCloseTo(18, 0);
      expect(style.fontWeight, `${title}: bold group title`).toBeGreaterThanOrEqual(800);
      // §5.5: Nunito only — the app never falls back to a system face.
      expect(style.fontFamily, `${title}: Nunito`).toMatch(/Nunito/);
    }

    // The eyebrow that names the section stays (specs address it), demoted to
    // the label role so it cannot compete with the bold title.
    const eyebrow = await textStyle(page, 'Appearance');
    expect(eyebrow.fontSize).toBeLessThanOrEqual(13);

    // No narration paragraph between the title and the first control: the old
    // surface opened with a sentence about device appearance.
    await expect(
      dialog.getByText('Choose how super-habits should look on this device.', { exact: true }),
    ).toHaveCount(0);
    await expect(
      dialog.getByText('Reduced motion swaps large animations for instant state changes.', {
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test('theme picker is an OptionRow list with live per-theme previews', async ({ page }) => {
    const dialog = await openSettings(page);
    let picker = await openThemePicker(page, dialog);

    // Every registered theme is a radio OptionRow named `<Theme>, <appearance> theme`.
    const nord = picker.getByRole('radio', { name: /Nord Arctic, dark theme/i });
    await nord.scrollIntoViewIfNeeded();
    await expect(nord).toBeVisible();
    await expect(nord).toHaveAttribute('aria-checked', 'false');

    // Settings matches the default Sunlit Valley studio until told otherwise.
    const defaultDark = picker.getByRole('radio', { name: /^Momentum Mosaic Dark, dark theme/i });
    await expect(defaultDark).toHaveAttribute('aria-checked', 'false');

    const light = picker.getByRole('radio', { name: /^Momentum Mosaic Light, light theme/i });
    await expect(light).toHaveAttribute('aria-checked', 'true');

    // The live preview is painted from the PREVIEWED theme, not the active one:
    // compare the Nordic swatch canvas against the Light canvas.
    const previews = await picker.getByRole('radio', { name: /theme/i }).evaluateAll((nodes) =>
      nodes.map((node) => {
        const swatch = node.querySelector('[aria-hidden="true"]');
        const style = swatch ? getComputedStyle(swatch) : null;
        return {
          name: node.getAttribute('aria-label'),
          background: style?.backgroundColor ?? null,
        };
      }),
    );
    const nordPreview = previews.find((entry) => /Nord Arctic/i.test(entry.name ?? ''));
    const lightPreview = previews.find((entry) =>
      /^Momentum Mosaic Light, light theme/i.test(entry.name ?? ''),
    );
    expect(nordPreview?.background).toBeTruthy();
    expect(lightPreview?.background).toBeTruthy();
    expect(nordPreview!.background).not.toBe(lightPreview!.background);

    // A night theme picked from a light studio must show at once, and stick.
    await picker.getByRole('radio', { name: /Nord Arctic, dark theme/i }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.themeId))
      .toBe('nord-arctic');

    picker = await openThemePicker(page, dialog);
    await expect(picker.getByRole('radio', { name: /Nord Arctic, dark theme/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(
      picker.getByRole('radio', { name: /^Momentum Mosaic Dark, dark theme/i }),
    ).toHaveAttribute('aria-checked', 'false');
    await expect(
      picker.getByRole('radio', { name: /^Momentum Mosaic Light, light theme/i }),
    ).toHaveAttribute('aria-checked', 'false');
  });

  test('Haptics and Reward sounds are single switches, not pill pairs', async ({ page }) => {
    const dialog = await openSettings(page);
    await dialog.getByText('Reward feedback', { exact: true }).scrollIntoViewIfNeeded();

    for (const name of ['Haptics', 'Reward sounds'] as const) {
      const toggle = dialog.getByRole('switch', { name, exact: true });
      await toggle.scrollIntoViewIfNeeded();
      await expect(toggle).toBeVisible();

      // Default preferences are both on.
      await expect(toggle).toHaveAttribute('aria-checked', 'true');

      // A click flips the preference and the value row restates it.
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
    }

    await expect(dialog.getByText('All reward sounds are off.', { exact: true })).toBeVisible();
    await expect(
      dialog.getByText('Vibration feedback is off. Rewards are visual only.', { exact: true }),
    ).toBeVisible();

    // Persistence: the stored choice survives a reload (rewardFeedback.ts owns
    // `superhabits.rewardFeedback`). URL hash `#settings` restores Settings directly.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tablist', { name: 'Section tabs' })).toBeVisible({
      timeout: 30_000,
    });
    await openSettingsScreen(page);
    await expect(page.getByText('All reward sounds are off.', { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    for (const name of ['Haptics', 'Reward sounds'] as const) {
      await expect(page.getByRole('switch', { name, exact: true })).toHaveAttribute(
        'aria-checked',
        'false',
      );
    }
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`notification toggle owns its padded hit area and keys (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 844 });
      const dialog = await openSettings(page);
      if (theme === 'dark') await dialog.getByRole('button', { name: 'Dark', exact: true }).click();
      const toggle = dialog.getByRole('switch', { name: 'Workout-day reminder', exact: true });
      await expect(toggle).toBeEnabled();
      await toggle.scrollIntoViewIfNeeded();
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
      const box = await toggle.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);

      // Top-centre lies inside the rounded target but outside its compact
      // 40x22 track. The extreme square corner is outside the circular hit
      // shape (verified with elementFromPoint), not an owned padding point.
      // Prove hit ownership too: a decorative 44px wrapper must not pass.
      const position = { x: box!.width / 2, y: 2 };
      expect(
        await toggle.evaluate((node, point) => {
          const bounds = node.getBoundingClientRect();
          const hit = document.elementFromPoint(bounds.left + point.x, bounds.top + point.y);
          return hit === node || (hit !== null && node.contains(hit));
        }, position),
      ).toBe(true);
      await toggle.click({ position });
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
      await expect(toggle).toBeEnabled();
      await toggle.focus();
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
      await expect(toggle).toBeEnabled();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
      await expect(toggle).toBeEnabled();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await openSettingsScreen(page);
      await expect(
        page.getByRole('switch', { name: 'Workout-day reminder', exact: true }),
      ).toHaveAttribute('aria-checked', 'true');
    });
  }

  test('the switch keeps its accessible and keyboard contract', async ({ page }) => {
    const dialog = await openSettings(page);
    await dialog.getByText('Reward feedback', { exact: true }).scrollIntoViewIfNeeded();

    const toggle = dialog.getByRole('switch', { name: 'Haptics', exact: true });
    await toggle.focus();

    // Space toggles it (RN-Web maps Space only to button-shaped roles, so the
    // switch binds it itself).
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');

    // Enter returns it to on.
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
  });

  test('a link from a studio lands on its own section, with focus on the heading', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await clearDatabase(page);
    const settings = page.locator('#sh-section-panel-settings');
    const expectLanding = async (title: string) => {
      const heading = settings.getByRole('heading', { name: title, exact: true });
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      await settings.getByRole('button', { name: 'Close settings', exact: true }).click();
      await expect(settings).toBeHidden();
    };

    await switchSection(page, 'calories');
    await page.getByRole('button', { name: 'Edit goals', exact: true }).click();
    await expectLanding('Daily calorie and macro goals');

    await switchSection(page, 'pomodoro');
    await page.getByRole('button', { name: /^Timer defaults/ }).click();
    await expectLanding('Focus defaults');

    // The plain button passes its press event, which is not a section.
    await page.getByRole('button', { name: 'Open settings', exact: true }).click();
    await expect(settings.getByText('Theme and display', { exact: true })).toBeInViewport();
  });

  test('Settings and Passport each have one page heading', async ({ page }) => {
    const settings = await openSettings(page);
    await expect(settings.getByRole('heading', { level: 1 })).toHaveText(['Settings']);
    expect(await settings.getByRole('heading', { level: 2 }).count()).toBeGreaterThan(5);
    await settings.getByRole('button', { name: 'Close settings', exact: true }).click();

    await switchSection(page, 'momentum');
    const passport = page.locator('#sh-section-panel-momentum');
    await expect(passport.getByRole('heading', { level: 1 })).toHaveText(['Passport']);
  });

  test('fits 360/375/390 with no horizontal overflow and >=44pt controls', async ({ page }) => {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      const dialog = await openSettings(page);
      await expect(dialog.getByText('Theme and display', { exact: true })).toBeVisible({
        timeout: 30_000,
      });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${viewport.width}: no horizontal page overflow`).toBeLessThanOrEqual(0);

      // The compact theme picker rows and switch positions are the narrowest controls.
      const picker = await openThemePicker(page, dialog);
      const nord = picker.getByRole('radio', { name: /Nord Arctic, dark theme/i });
      await nord.scrollIntoViewIfNeeded();
      const rowBox = (await nord.boundingBox())!;
      expect(rowBox.height, `${viewport.width}: option row >=44`).toBeGreaterThanOrEqual(44);
      await picker.getByRole('button', { name: 'Close' }).click();

      const toggle = dialog.getByRole('switch', { name: 'Haptics', exact: true });
      await toggle.scrollIntoViewIfNeeded();
      const switchBox = (await toggle.boundingBox())!;
      expect(switchBox.height, `${viewport.width}: switch >=44`).toBeGreaterThanOrEqual(44);
      expect(switchBox.width, `${viewport.width}: switch >=44 wide`).toBeGreaterThanOrEqual(44);
      const wrapped = await toggle.evaluate((el) => {
        const first = el.firstElementChild as HTMLElement | null;
        return first ? first.getBoundingClientRect().height : 0;
      });
      expect(wrapped, `${viewport.width}: switch track renders`).toBeGreaterThan(0);
    }
  });

  test('keeps every string the other specs assert', async ({ page }) => {
    const dialog = await openSettings(page);

    for (const text of [
      'Theme and display',
      'Current appearance',
      'Effective motion',
      'Haptics',
      'Reward sounds',
    ]) {
      await expect(dialog.getByText(text, { exact: true }).first()).toBeVisible();
    }
    // Mode chips stay button-shaped toggles (fresh install matches the studio).
    await expect(dialog.getByRole('button', { name: 'Studio', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(dialog.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(dialog.getByRole('button', { name: 'Light', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // Compact theme picker hosts all 14 themes with Day/Night group labels.
    const picker = await openThemePicker(page, dialog);
    await expect(picker.getByRole('radio', { name: /Cyberpunk Neon, dark theme/i })).toBeVisible();
    await expect(picker.getByText('Day theme', { exact: true })).toBeVisible();
    await expect(picker.getByText('Night theme', { exact: true }).first()).toBeVisible();
  });
});
