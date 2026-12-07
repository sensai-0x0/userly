import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// v1.1 FE-01: the recorded trace renders the impact-1 contract from validated synthetic fixtures,
// explains blockers and unavailable actions, and supports deep links, without a service.
test('the recorded trace explains each step from the impact-1 fixtures', async ({ page }) => {
  await page.goto('/#impact');
  const empty = page.getByRole('region', { name: 'Recorded trace' });
  await expect(empty).toContainText('comes from the workflow service');
  await expect(empty.getByRole('link', { name: 'Connect the workflow service' })).toHaveAttribute('href', '#settings/workflow');

  const fixture = page.getByLabel('Preview a synthetic fixture');
  await fixture.selectOption('empty');
  const recorded = page.getByRole('list', { name: 'Recorded trace from intent to outcome' });
  const step = (name: string) => recorded.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();
  await expect(step('Product intent')).toContainText('Up next');
  await expect(page.getByText(/^Nothing is recorded for this study yet/)).toBeVisible();

  await fixture.selectOption('delivered');
  await expect(page.getByText('Nothing can move forward right now. Each blocked step says why.')).toBeVisible();
  const outcome = step('Measured outcome');
  await expect(outcome).toContainText('Blocked');
  await expect(outcome).toContainText('No analytics source is connected');
  await expect(outcome).toContainText('Start live capture');
  await expect(outcome).toContainText('outside Userly');
  await expect(step('Delivery')).toContainText('Finished');

  await fixture.selectOption('intent-revised');
  await expect(step('Product decision')).toContainText('Out of date');
  await expect(step('Product decision')).toContainText('superseded by an upstream change');

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

test('a saved view opens every step and is remembered in this browser', async ({ page }) => {
  await page.goto('/#impact');
  await page.getByLabel('Preview a synthetic fixture').selectOption('empty');
  const recorded = page.getByRole('list', { name: 'Recorded trace from intent to outcome' });
  await expect(recorded.locator('.trace-toggle')).not.toHaveCount(0);
  await page.getByLabel('Open every step (remembered in this browser)').check();
  await expect(recorded.locator('.trace-toggle')).toHaveCount(0);
  await expect(page.locator('#impact-step-outcome')).toContainText('No analytics source is connected');

  await page.reload();
  await page.getByLabel('Preview a synthetic fixture').selectOption('empty');
  await expect(page.getByLabel('Open every step (remembered in this browser)')).toBeChecked();
  await expect(recorded.locator('.trace-toggle')).toHaveCount(0);
  const stored = await page.evaluate(() => localStorage.getItem('userly.impact.view.v1'));
  expect(stored).toBe('{"openAllSteps":true}');
});

test('the recorded trace passes axe in the system dark theme with every step open', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#impact');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('Preview a synthetic fixture').selectOption('intent-revised');
  await page.getByLabel('Open every step (remembered in this browser)').check();
  await expect(page.locator('.recorded-invalidation')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

test('a deep link opens and focuses one recorded step', async ({ page }) => {
  await page.goto('/#impact/trace/evidence');
  await page.getByLabel('Preview a synthetic fixture').selectOption('empty');
  const heading = page.getByRole('heading', { name: 'Evidence', exact: true, level: 3 });
  await expect(heading).toBeFocused();
  const toggle = heading.getByRole('button', { name: 'Evidence' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#impact-step-evidence')).toContainText('No readouts are recorded.');
});
