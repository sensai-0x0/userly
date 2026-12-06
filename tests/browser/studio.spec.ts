import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('test_studio_01: connect form renders without starting work and has no serious axe violations', async ({ page }) => {
  const runRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/stages\/[a-z]+\/(start|retry|input)/.test(request.url())) runRequests.push(request.url());
  });
  await page.goto('/#studio/discovery');
  await expect(page.getByRole('heading', { name: 'Documentation stages', level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Studio' })).toHaveAttribute('aria-current', 'page');

  await expect(page.getByRole('heading', { name: 'Documentation needs the workflow service' })).toBeVisible();
  await expect(page.getByLabel('Bearer credential')).toBeHidden();
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill('Not Valid');
  await page.getByLabel('Bearer credential').fill('0123456789abcdef0123');
  await page.getByRole('button', { name: 'Connect' }).click();
  const error = page.getByRole('alert');
  await expect(error).toContainText('lowercase letters');
  await expect(page.getByLabel('Study ID')).toHaveAttribute('aria-describedby', await error.getAttribute('id') ?? '');

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  const serious = results.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
  expect(serious.map(({ id, nodes }) => id + ': ' + nodes.map((node) => node.target.join(' ')).join(', '))).toEqual([]);
  expect(runRequests).toEqual([]);
});
