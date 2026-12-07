import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const token = 'studio-e2e-credential-0001';

async function connect(page: Page, project: string, create = true) {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill(project);
  await page.getByLabel('Bearer credential').fill(token);
  if (create) {
    await page.getByLabel('Create a synthetic fixture').check();
    await page.getByLabel('Fixture name').fill('Synthetic documentation study');
  }
  await page.getByRole('button', { name: create ? 'Create & connect' : 'Connect', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Product strategist' })).toBeVisible();
}

async function answerQuestions(page: Page) {
  const questions = page.locator('form.studio-questions');
  await expect(questions).toBeVisible();
  await questions.getByLabel('What problem does it solve, and for whom?').fill('Research teams lose context between studies.');
  await questions.getByLabel('Who is the primary intended audience?').fill('Product researchers at software companies');
  await questions.getByLabel('What are the measurable objectives for the next stage?').fill('Validate the problem with ten teams.');
  await questions.getByRole('button', { name: 'Save answers' }).click();
}

const stages = (page: Page) => page.getByRole('navigation', { name: 'Research lifecycle' });
const ideaDocument = (page: Page) => page.getByRole('heading', { name: 'Product vision and intent' });

test('validated documentation stays in its own stage and an author cannot approve it', async ({ page }) => {
  await connect(page, 'documentation-scope-' + Date.now().toString(36));
  await page.getByRole('button', { name: 'Start documentation', exact: true }).click();
  await answerQuestions(page);
  await expect(ideaDocument(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /Approve/ })).toHaveCount(0);

  await stages(page).getByRole('link', { name: /Discovery/ }).click();
  await expect(page).toHaveURL(/#studio\/discovery$/);
  await expect(page.getByRole('heading', { name: 'Product strategist' })).toHaveCount(0);
  await expect(ideaDocument(page)).toHaveCount(0);

  await stages(page).getByRole('link', { name: /Ideation/ }).click();
  await expect(ideaDocument(page)).toBeVisible();
});

const authorToken = 'studio-llm-fixture-author-0001';
const reviewerToken = 'studio-llm-fixture-reviewer-0001';

async function fillConnection(page: Page, project: string, token: string) {
  await page.getByLabel('Study ID').fill('llm-fixture-' + project);
  await page.getByLabel('Bearer credential').fill(token);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText('Synthetic intelligence fixture')).toBeVisible();
}

async function connectFixture(page: Page, project: string, token = authorToken) {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await fillConnection(page, project, token);
}

test('synthetic stream presents provisional text, then a reloadable saved document', async ({ page }, info) => {
  const streamRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/events')) streamRequests.push(request.url());
  });
  await connectFixture(page, 'success');
  expect(streamRequests).toEqual([]);
  await page.getByRole('button', { name: 'Start documentation' }).click();
  const answer = page.getByLabel('What problem does it solve, and for whom?');
  await answer.fill('Draft answer stays here.');
  await stages(page).getByRole('link', { name: /Discovery/ }).click();
  await expect(answer).toHaveCount(0);
  await stages(page).getByRole('link', { name: /Ideation/ }).click();
  await expect(answer).toHaveValue('Draft answer stays here.');
  await answerQuestions(page);
  const preview = page.getByRole('region', { name: 'Provisional draft' });
  await expect(preview).toBeVisible();
  await page.screenshot({ path: info.outputPath('active-preview.png') });
  await expect(ideaDocument(page)).toBeVisible({ timeout: 12_000 });
  await expect(preview).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Approve/ })).toHaveCount(0);
  await page.reload();
  await page.getByText('Connect with a credential', { exact: true }).click();
  await fillConnection(page, 'success', authorToken);
  await expect(ideaDocument(page)).toBeVisible();
  await page.screenshot({ path: info.outputPath('finished-desktop.png') });
});

test('stream reconnects from the last durable cursor and converges on the saved revision', async ({ page }) => {
  const cursors: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/events')) cursors.push(request.headers()['last-event-id'] ?? '0');
  });
  await connectFixture(page, 'reconnect');
  await page.getByRole('button', { name: 'Start documentation' }).click();
  await answerQuestions(page);
  await expect.poll(() => cursors.some((cursor) => Number(cursor) > 0), { timeout: 10_000 }).toBe(true);
  await expect(ideaDocument(page)).toBeVisible({ timeout: 12_000 });
  await expect(page.getByRole('region', { name: 'Provisional draft' })).toHaveCount(0);
});

test('queue acknowledgement and cancellation remain separate on phone and with reduced motion', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await connectFixture(page, 'cancel');
  await page.getByRole('button', { name: 'Start documentation' }).click();
  const input = page.getByLabel('Instruction for the next supported step');
  await input.fill('Use the sample journey.\nKeep the objective visible.');
  await input.press('Tab');
  await expect(page.getByRole('button', { name: 'Queue instruction' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Instruction 1 · Queued')).toBeVisible();
  await answerQuestions(page);
  await expect(page.getByRole('region', { name: 'Provisional draft' })).toBeVisible();
  const scan = await new AxeBuilder({ page }).include('#workspace-content').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(scan.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: info.outputPath('active-phone.png') });
  await page.getByRole('button', { name: 'Cancel run' }).click();
  await expect(page.getByRole('button', { name: 'Continue documentation' })).toBeVisible();
  await expect(page.getByText(/Delivery is unconfirmed/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Provisional draft' })).toHaveCount(0);
  await expect(ideaDocument(page)).toHaveCount(0);
});

test('failed synthetic run shows recovery and can retry through the workflow service', async ({ page }) => {
  await connectFixture(page, 'failure');
  await page.getByRole('button', { name: 'Start documentation' }).click();
  await answerQuestions(page);
  await expect(page.getByText('The model took too long to respond. Saved work is safe.', { exact: true })).toBeVisible({ timeout: 12_000 });
  await expect(ideaDocument(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(ideaDocument(page)).toBeVisible({ timeout: 12_000 });
});

test('switching project or credential replaces run state and keeps review independent', async ({ page }) => {
  await connectFixture(page, 'approval');
  await page.getByRole('button', { name: 'Start documentation' }).click();
  await answerQuestions(page);
  await expect(page.getByRole('region', { name: 'Provisional draft' })).toBeVisible();

  await page.getByRole('button', { name: 'Switch project', exact: true }).click();
  await fillConnection(page, 'success', authorToken);
  await expect(page.getByText('llm-fixture-success', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Provisional draft' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Queue instruction' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Switch project', exact: true }).click();
  await fillConnection(page, 'approval', reviewerToken);
  await expect(ideaDocument(page)).toBeVisible({ timeout: 12_000 });
  await expect(page.getByRole('button', { name: 'Reopen for revision' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Approve for review' }).click();
  await expect(page.getByText(/Reviewer approved/)).toBeVisible();
});
