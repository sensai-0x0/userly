import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// U6 gate: impact and uncertainty can be understood without reading the graph.
test('the intelligence map explains impact, gaps and contradictions, with an outline alternative', async ({ page }) => {
  await page.goto('/#studio/frame');
  await page.getByLabel('Product', { exact: true }).fill('Storefront');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  await page.goto('/#studio/artifacts/survey');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.goto('/#studio/frame');
  await page.getByLabel('Decision to inform').fill('Decide whether to remove the cart step');
  await page.getByRole('button', { name: 'Save research intake' }).click();

  await page.goto('/#knowledge');
  await page.locator('.map-board').getByRole('link', { name: /^Pin the codebase/ }).focus();
  await expect(page.locator('.impact-panel')).toContainText('If it changes, 5 steps need review');

  const contradictions = page.getByRole('region', { name: /Contradictions/ });
  await expect(contradictions).toContainText('Survey guide no longer matches the brief');
  await expect(contradictions).toContainText('It was drafted before these changed: Decision.');
  await expect(page.getByRole('region', { name: /Gaps/ })).toContainText('Audience is unknown');
  await expect(page.getByRole('region', { name: 'Assumptions and evidence' })).toContainText('None registered');

  await page.getByRole('radio', { name: 'Outline' }).check();
  await expect(page.locator('.map-board')).toHaveCount(0);
  const outline = page.locator('.map-outline');
  await expect(outline.getByRole('link', { name: /Usability protocol, Waiting on earlier steps/ })).toBeVisible();
  await expect(outline).toContainText('Needs Map the journey to code, PMF experiment. Feeds Decision memo.');

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});
