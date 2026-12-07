import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// U7 gate: a decision traces through evidence, engineering and outcome, and every
// link Userly cannot support is marked instead of filled in.
test('product impact traces intent to outcome and marks unsupported links', async ({ page }) => {
  await page.goto('/#studio/frame');
  await page.getByLabel('Product', { exact: true }).fill('Storefront');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  for (const kind of ['survey', 'issue']) {
    await page.goto('/#studio/artifacts/' + kind);
    await page.getByRole('button', { name: 'Save draft' }).click();
  }

  await page.goto('/');
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Product impact' }).click();
  const trace = page.getByRole('list', { name: 'Trace from intent to outcome' });
  const link = (name: string) => trace.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });
  await expect(link('Product intent')).toContainText('Supported');
  await expect(link('Research plan')).toContainText('Proposed, not evidence');
  await expect(link('Evidence')).toContainText('Unsupported: no source');
  await expect(link('Engineering change')).toContainText('Delivery issue drafted');
  await expect(link('Measured outcome')).toContainText('Not recorded');

  // FE-00: one link is up next with the page's only primary action; pending links fold and open in place.
  await expect(link('Assumptions')).toContainText('Up next');
  await expect(page.locator('#workspace-content .trace .button-primary')).toHaveCount(1);
  const outcome = trace.getByRole('button', { name: 'Measured outcome' });
  await expect(outcome).toHaveAttribute('aria-expanded', 'false');
  await expect(link('Measured outcome').getByText(/only a controlled comparison shows cause/)).toBeHidden();
  await outcome.click();
  await expect(outcome).toHaveAttribute('aria-expanded', 'true');
  await expect(link('Measured outcome').getByText(/only a controlled comparison shows cause/)).toBeVisible();
  const decision = trace.getByRole('button', { name: 'Product decision' });
  await decision.focus();
  await page.keyboard.press('Enter');
  await expect(decision).toHaveAttribute('aria-expanded', 'true');
  // FE-05: delivery is folded into the engineering change, with one shared note; there is no second panel.
  await expect(page.getByRole('region', { name: 'Engineering delivery' })).toHaveCount(0);
  await expect(link('Engineering change')).toContainText('not connected');

  const delivery = link('Engineering change').getByRole('list', { name: 'Delivery stages' });
  await expect(delivery.getByRole('listitem').first()).toContainText('Reached');
  await expect(delivery.getByText('Not recorded', { exact: true })).toHaveCount(4);

  await page.getByRole('link', { name: 'Plan what to revisit' }).click();
  await expect(page.getByRole('heading', { name: 'Change propagation', exact: true })).toBeVisible();
  await page.goBack();
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});
