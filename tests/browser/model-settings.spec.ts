import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the language model picker loads and refreshes only the selected provider', async ({ page }) => {
  const modelCalls: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/llm\/providers\/[^/]+\/models$/.test(path)) modelCalls.push(path.split('/').at(-2)!);
  });
  await page.goto('/#settings');
  await page.getByRole('link', { name: 'Language models' }).click();
  await page.getByRole('link', { name: 'Connect to the workflow service' }).click();
  await page.getByLabel('Study ID').fill('catalog-fixture');
  await page.getByLabel('Bearer credential').fill('studio-e2e-credential-0001');
  await page.getByLabel('Create a synthetic fixture').check();
  await page.getByLabel('Fixture name').fill('Catalog fixture');
  await page.getByRole('button', { name: 'Create & connect' }).click();
  await expect(page.getByRole('button', { name: 'Disconnect' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  await page.getByRole('link', { name: 'Language models' }).click();

  const provider = page.getByRole('combobox', { name: 'Provider' });
  await expect(provider.getByRole('option')).toHaveText(['Select a provider', 'Ollama (Local)', 'Anthropic', 'OpenAI', 'xAI']);
  await expect(page.getByRole('combobox', { name: 'Model', exact: true })).toHaveCount(0);
  expect(modelCalls).toEqual([]);

  await provider.selectOption('ollama');
  const models = page.getByRole('combobox', { name: 'Model', exact: true });
  await expect(models.getByRole('option')).toHaveText(['Select a model', 'fixture-local:1']);
  await models.selectOption('fixture-local:1');
  await page.getByRole('button', { name: 'Refresh models' }).click();
  await expect(models.getByRole('option')).toHaveText(['Select a model', 'fixture-local:2']);

  await provider.selectOption('openai');
  await expect(models).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'OPENAI_API_KEY' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Reference model' }).getByRole('option')).toContainText([
    'GPT-6.2 Sol (gpt-6.2-sol)',
  ]);
  expect(modelCalls).toEqual(['ollama', 'ollama', 'openai']);

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});
