import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('each lifecycle phase expands one description at a time', async ({ page }) => {
  await page.goto('/#home');
  const frame = page.getByRole('button', { name: /^Frame\b/ });
  const discover = page.getByRole('button', { name: /^Discover\b/ });

  await expect(frame).toHaveAttribute('aria-expanded', 'false');
  await frame.click();
  await expect(frame).toHaveAttribute('aria-expanded', 'true');
  const panel = page.getByRole('region', { name: 'Frame description' });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Turn one product decision into a researchable question.');
  await expect(panel.getByRole('link', { name: /G01/ })).toHaveAttribute('href', '#library/G01');
  await expect(panel.getByRole('link', { name: /Open documentation/ })).toHaveAttribute('href', '#studio/ideation');

  await discover.click();
  await expect(frame).toHaveAttribute('aria-expanded', 'false');
  await expect(discover).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Discover description' })).toBeVisible();
  await expect(page.locator('.hero-phase[aria-expanded="true"]')).toHaveCount(1);

  await discover.click();
  await expect(discover).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('region', { name: 'Discover description' })).toBeHidden();
});

test('the open phase description passes axe in both themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/#home');
    await page.reload();
    await page.getByRole('button', { name: /^Validate\b/ }).click();
    await expect(page.getByRole('region', { name: 'Validate description' })).toBeVisible();
    const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
    expect(results.violations.map(({ id }) => id), 'open phase in ' + colorScheme).toEqual([]);
  }
});
