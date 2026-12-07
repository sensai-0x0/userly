// RF-05: a model choice saved in Settings is sent with new Studio runs; the default sends nothing.
import { expect, test, type Page } from '@playwright/test';

const token = 'studio-e2e-credential-0001';
const storageKey = 'userly:model-choice:v1:e2e-author';

async function connect(page: Page, project: string) {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill(project);
  await page.getByLabel('Bearer credential').fill(token);
  await page.getByLabel('Create a synthetic fixture').check();
  await page.getByLabel('Fixture name').fill('Model choice fixture');
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { name: 'Product strategist' })).toBeVisible();
}

async function startBody(page: Page) {
  const request = page.waitForRequest((candidate) => /\/stages\/ideation\/start$/.test(candidate.url()) && candidate.method() === 'POST');
  await page.getByRole('button', { name: 'Start documentation' }).click();
  return (await request).postDataJSON() as Record<string, unknown>;
}

test('the deployment default sends no model field', async ({ page }) => {
  await connect(page, 'model-default-' + Date.now().toString(36));
  const body = await startBody(page);
  expect('model' in body).toBe(false);
});

test('a saved "deterministic templates" choice is sent as null and the run still completes', async ({ page }) => {
  await page.addInitScript(([key]) => {
    window.localStorage.setItem(key, JSON.stringify({ v: 1, provider: null, model: null }));
  }, [storageKey]);
  await connect(page, 'model-deterministic-' + Date.now().toString(36));
  const body = await startBody(page);
  expect(body.model).toBeNull();
  await expect(page.locator('form.studio-questions')).toBeVisible({ timeout: 10_000 });
});
