import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// U3 gate: a nontechnical user can frame and refine a study from the Studio
// without disconnected navigation, a credential form or documentation.
test('the Studio frames a study from the brief, asking only what matters now', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/api/')) calls.push(request.url()); });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Studio' }).click();

  await expect(page.getByRole('heading', { name: 'Frame the decision this study informs', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Bearer credential')).toHaveCount(0);
  const questions = page.locator('.study-questions');
  await expect(questions.getByRole('button')).toHaveText([
    'Which product decision should this research inform?',
    'Which web journey does the decision affect?',
  ]);
  await expect(page.getByRole('button', { name: /Show \d+ more unknown facts/ })).toBeVisible();

  await questions.getByRole('button', { name: 'Which product decision should this research inform?' }).click();
  await expect(page.getByRole('heading', { name: 'Decision', level: 2 })).toBeFocused();
  await page.getByLabel('Which product decision should this research inform?').fill('Decide whether to simplify checkout');
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.getByRole('heading', { name: 'Decide whether to simplify checkout', level: 1 })).toBeVisible();

  await page.locator('.study-questions').getByRole('button', { name: 'Which web journey does the decision affect?' }).click();
  await page.getByLabel('Which web journey does the decision affect?').fill('Checkout');
  await page.getByRole('button', { name: 'Save journey' }).click();
  await expect(page.getByRole('heading', { name: 'Pin the codebase' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Current project' })).toContainText('1 of 8 steps');

  await page.getByRole('button', { name: /Show \d+ more unknown facts/ }).click();
  await page.getByRole('button', { name: /^Assumptions to test/ }).click();
  await page.getByLabel(/What do you believe/).fill('A shorter form reduces drop-off');
  await page.getByRole('button', { name: 'Save assumptions to test' }).click();
  await expect(page.getByRole('heading', { name: 'Assumptions to test', level: 2 }).first()).toBeVisible();
  await expect(page.getByText('Untested', { exact: true })).toBeVisible();

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
  expect(calls, 'opening and editing the Studio never calls a service').toEqual([]);
});
