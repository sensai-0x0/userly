import { expect, test } from '@playwright/test';

// v1.1 FE-06: motion marks validated changes only, reduced motion keeps every interaction,
// the trace holds at phone width, and switching traces stays fast.
test('only steps whose recorded state changed are marked, and never on first load', async ({ page }) => {
  await page.goto('/#impact');
  const fixture = page.getByLabel('Preview a synthetic fixture');
  await fixture.selectOption('decision-reviewed');
  await expect(page.locator('#impact-step-intent')).toBeVisible();
  await expect(page.locator('.recorded-node[data-changed]')).toHaveCount(0);

  await fixture.selectOption('delivered');
  await expect(page.locator('#impact-step-delivery')).toHaveAttribute('data-changed', 'true');
  await expect(page.locator('#impact-step-outcome')).toHaveAttribute('data-changed', 'true');
  await expect(page.locator('#impact-step-intent')).not.toHaveAttribute('data-changed', /.*/);
});

test('reduced motion removes movement but keeps expansion and highlighting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#impact');
  await page.getByLabel('Preview a synthetic fixture').selectOption('empty');
  const toggle = page.getByRole('list', { name: 'Recorded trace from intent to outcome' }).getByRole('button', { name: 'Evidence' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const duration = await page.locator('#recorded-detail-evidence').evaluate((element) => getComputedStyle(element).animationDuration);
  expect(Number.parseFloat(duration)).toBeLessThan(0.001);
  await page.locator('#impact-step-intent').hover();
  await expect(page.locator('#impact-step-assumptions')).toHaveAttribute('data-related', 'downstream');
});

test('the impact area holds at phone width with every step open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/#impact');
  await page.getByLabel('Preview a synthetic fixture').selectOption('delivered');
  const closed = page.locator('#workspace-content .trace-toggle[aria-expanded="false"]');
  while (await closed.count() > 0) await closed.first().click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('switching to a recorded trace renders within a second', async ({ page }) => {
  await page.goto('/#impact');
  const started = Date.now();
  await page.getByLabel('Preview a synthetic fixture').selectOption('intent-revised');
  await expect(page.locator('.recorded-node')).toHaveCount(8);
  expect(Date.now() - started).toBeLessThan(1000);
});
