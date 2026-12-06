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

test('lifecycle steps expand in place to show state, prerequisites and output', async ({ page }) => {
  await page.goto('/#studio');
  const frame = page.getByRole('button', { name: /^Frame\b.*Up next/ });
  await expect(frame).toHaveAttribute('aria-expanded', 'true');
  const validate = page.getByRole('button', { name: /^Validate/ });
  await validate.click();
  await expect(frame).toHaveAttribute('aria-expanded', 'false');
  const panel = page.getByRole('region', { name: 'Validate steps' });
  await expect(panel).toContainText('Waiting on earlier steps');
  await expect(panel.getByRole('link', { name: 'Survey guide' })).toHaveAttribute('href', '#studio/artifacts/survey');
  await expect(panel).toContainText('Produces: A PMF experiment draft');
  await validate.press('Enter');
  await expect(panel).toBeHidden();
});

test('reduced motion keeps every interaction and removes the movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#studio');
  await page.getByRole('button', { name: /^Test\b/ }).click();
  const panel = page.getByRole('region', { name: 'Test steps' });
  await expect(panel).toBeVisible();
  const duration = await panel.evaluate((element) => parseFloat(getComputedStyle(element).animationDuration));
  expect(duration).toBeLessThan(0.01);
  await page.locator('.study-questions').getByRole('button').first().click();
  await expect(page.getByRole('heading', { name: 'Decision', level: 2 })).toBeFocused();
});

test('artifacts open at four depths, keep evidence apart from the plan, and pass axe', async ({ page }) => {
  await page.goto('/#studio');
  await page.locator('.study-questions').getByRole('button').first().click();
  await page.getByLabel('Which product decision should this research inform?').fill('Decide whether to simplify checkout');
  await page.getByRole('button', { name: 'Save decision' }).click();
  await page.goto('/#studio/artifacts/usability');
  const library = page.getByRole('complementary', { name: 'Artifact library' });
  await expect(library.getByRole('button', { name: /^Usability protocol/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/No consent plan yet/)).toBeVisible();
  await expect(page.getByText(/Moderated usability session needs the research service/)).toBeVisible();
  await page.getByRole('radio', { name: 'Explore' }).check();
  await expect(page.getByText('Preview from the current brief. It is not saved yet.')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Evidence and open decisions/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search artifacts' }).fill('engineering');
  await expect(library.getByRole('button')).toHaveCount(1);
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});
