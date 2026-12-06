// Phase 4/5 end to end: the studio against the real stage API with deterministic templates.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const token = 'studio-e2e-credential-0001';

async function connect(page: Page, project: string, create: boolean) {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill(project);
  await page.getByLabel('Bearer credential').fill(token);
  if (create) {
    await page.getByLabel('Create a synthetic fixture').check();
    await page.getByLabel('Fixture name').fill('Studio flow fixture');
  }
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { name: 'Product strategist' })).toBeVisible();
}

async function answer(page: Page, answers: Record<string, string>) {
  for (const [prompt, value] of Object.entries(answers)) await page.getByLabel(prompt).fill(value);
  await page.getByRole('button', { name: 'Save answers' }).click();
}

test('test_studio_03: all six stages run end to end in the browser', async ({ page }) => {
  test.setTimeout(90_000);
  await connect(page, 'studio-all-' + Date.now().toString(36), true);
  const nav = page.getByRole('navigation', { name: 'Research lifecycle' });
  for (const stage of ['Ideation', 'Discovery', 'PMF', 'POC', 'Usability', 'Deployment']) {
    await nav.getByRole('link', { name: new RegExp(stage) }).click();
    await page.getByRole('button', { name: 'Start documentation' }).click();
    const form = page.locator('form.studio-questions');
    await expect(form.or(page.getByText('Finished', { exact: true }).first())).toBeVisible({ timeout: 10_000 });
    if (await form.isVisible()) {
      for (const field of await form.locator('textarea').all()) {
        await field.fill('Synthetic answer: ' + ((await field.getAttribute('name')) ?? 'fact').replaceAll('_', ' '));
      }
      await page.getByRole('button', { name: 'Save answers' }).click();
    }
    await expect(page.getByText('Finished', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  }
  // Each stage finished in turn. Later answers supply facts that earlier documents recorded as
  // unknown, so those earlier stages are correctly shown as stale rather than silently rewritten.
  for (const stage of ['Ideation', 'Discovery', 'PMF', 'POC', 'Usability']) {
    await expect(nav.getByRole('link', { name: new RegExp(stage) })).toContainText(/Completed|Stale/);
  }
  await expect(nav.getByRole('link', { name: /Deployment/ })).toContainText('Completed');
  await nav.getByRole('link', { name: /Ideation/ }).click();
  await expect(page.getByText(/was provided \(previously unknown\)/).first()).toBeVisible();
});

test('test_studio_02: Ideation goes from INACTIVE to FINISHED and survives a reload', async ({ page }) => {
  const project = 'studio-flow-' + Date.now().toString(36);
  const runRequests: string[] = [];
  page.on('request', (request) => { if (/\/stages\/[a-z]+\/start$/.test(request.url())) runRequests.push(request.url()); });
  await connect(page, project, true);
  await expect(page.getByText('Ready when you are')).toBeVisible();
  for (const stage of ['Discovery', 'PMF', 'POC', 'Usability', 'Deployment', 'Ideation']) {
    await page.getByRole('navigation', { name: 'Research lifecycle' }).getByRole('link', { name: new RegExp(stage) }).click();
  }
  expect(runRequests, 'navigating never starts a run').toEqual([]);

  await page.getByRole('button', { name: 'Start documentation' }).click();
  await expect(page.getByText('Questions that affect this document')).toBeVisible();
  await answer(page, {
    'What problem does it solve, and for whom?': 'Research teams lose context between studies.',
    'Who is the primary intended audience?': 'Product researchers at SaaS companies',
    'What are the measurable objectives for the next stage?': 'Validate the problem with ten teams.',
  });
  await expect(page.getByText('Finished', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('heading', { name: 'Product vision and intent' })).toBeVisible();
  await expect(page.getByText('Studio flow fixture').first()).toBeVisible();
  expect(runRequests).toHaveLength(1);

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical').map(({ id }) => id)).toEqual([]);

  await page.reload();
  await connect(page, project, false);
  await expect(page.getByText('Finished', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Product vision and intent' })).toBeVisible();
});

test('U4: a lost connection is reported calmly and recovers without losing work', async ({ page }) => {
  await connect(page, 'studio-reconnect-' + Date.now().toString(36), true);
  await expect(page.getByText('Ready when you are')).toBeVisible();

  // The workflow service stops answering workspace reads; the run itself still starts.
  await page.route('**/workspace', (route) => route.request().method() === 'GET' ? route.abort() : route.continue());
  await page.getByRole('button', { name: 'Start documentation' }).click();
  const status = page.locator('.connection-status');
  await expect(status).toContainText('Lost contact with the workflow service. Saved work is safe.');
  await expect(status).toHaveAttribute('role', 'status');
  await expect(status).toContainText(/try again in about \d+ seconds?/);

  await page.unroute('**/workspace');
  await status.getByRole('button', { name: 'Try now' }).click();
  await expect(status).toHaveCount(0);
  await expect(page.getByText('Questions that affect this document')).toBeVisible();
});
