import { expect, test } from './fixtures';
import { clearDatabase } from './helpers/db';
import { returnToApp } from './helpers/dbHarness';
import { goToTab } from './helpers/navigation';
import { seedSql } from './helpers/seed';

// The update prompt over an open form is covered in pwa-update.spec.ts.
test('a celebration opens above the habit details that earned it', async ({ page }) => {
  await goToTab(page, 'habits');
  await clearDatabase(page);
  await seedSql(
    page,
    `INSERT INTO habits (id,name,target_per_day,category,icon,color,created_at,updated_at)
     VALUES ('habit_stack_1','Stretch',1,'anytime','check-circle','#22c55e','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z');`,
  );
  await returnToApp(page);
  await goToTab(page, 'habits');

  await page.getByRole('button', { name: /^Open Stretch details/ }).click();
  const details = page.getByRole('dialog', { name: /Stretch/ });
  await details.getByRole('button', { name: 'Check In', exact: true }).click();

  // A real click fails when another dialog covers the button.
  const celebrate = page.getByRole('button', { name: 'Celebrate', exact: true });
  await celebrate.click({ timeout: 10_000 });
  await expect(celebrate).toHaveCount(0);
  await expect(details).toBeVisible();
});
