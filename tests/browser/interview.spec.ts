import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const e2eToken = 'studio-e2e-credential-0001'; // the e2e API's test-only author credential

async function startProject(page: Page, id: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Start a new project' }).click();
  await expect(page).toHaveURL(/#studio\/interview$/);
  await expect(page.getByRole('heading', { name: 'Start a new project' })).toBeVisible();
  await expect(page.getByLabel('Create a synthetic fixture')).toBeChecked();
  await page.getByLabel('Study ID').fill(id);
  await page.getByLabel('Bearer credential').fill(e2eToken);
  await page.getByLabel('Fixture name').fill('Research Hub');
  await page.getByRole('button', { name: 'Create & connect' }).click();
}

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  return results.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => id + ': ' + nodes.map((node) => node.target.join(' ')).join(', '));
}

test('interview: a new project is talked through, fills the brief, and a later phase updates an earlier one', async ({ page }) => {
  await startProject(page, 'interview-e2e');
  const log = page.getByRole('log', { name: 'Ideation conversation' });
  const canvas = page.getByRole('region', { name: 'Product vision and intent' });
  await expect(log).toContainText('What problem does it solve, and for whom?');
  await expect(canvas).toContainText('Research Hub', { timeout: 10_000 });

  // A few words.
  const answer = page.getByLabel('Your answer');
  await answer.fill('Teams lose research context between studies');
  await answer.press('Enter');
  await expect(log.getByText('Noted: Problem', { exact: true })).toBeVisible();
  await expect(canvas).toContainText('Teams lose research context between studies');
  await expect(answer).toBeFocused();

  // Nothing at all: a suggestion, recorded as an assumption.
  await page.getByRole('button', { name: 'Suggest for me' }).click();
  await expect(log).toContainText('Asked for a suggestion');
  await expect(canvas.locator('.canvas-key[data-status="assumed"]')).toHaveCount(1);
  await expect(canvas).toContainText('Assumed');

  // A lot at once.
  await answer.fill('Objectives: Ten validated interviews this quarter\nMarket: Small SaaS teams');
  await page.getByRole('button', { name: 'Send answer' }).click();
  await expect(log).toContainText('I picked up 2 things');
  await expect(canvas).toContainText('Small SaaS teams');

  // A later phase changes what Ideation settled: it proposes, it does not overwrite.
  const rail = page.getByRole('navigation', { name: 'Interview phases' });
  await rail.getByRole('link', { name: /^PMF/ }).click();
  const pmfLog = page.getByRole('log', { name: 'PMF conversation' });
  await expect(pmfLog).toContainText('carrying forward');
  await answer.fill('Market: Design agencies');
  await answer.press('Enter');
  await expect(pmfLog.getByText('Flagged for Ideation: Market', { exact: true })).toBeVisible();
  await expect(pmfLog).toContainText('I’ll flag market for Ideation to review');
  await expect(page.getByRole('region', { name: 'Product-market fit validation plan' })).toContainText('update pending');
  const ideation = rail.getByRole('link', { name: /^Ideation/ });
  await expect(ideation).toHaveAttribute('data-indicator', 'glow-first');
  await expect(ideation).toContainText('updated');
  await expect(ideation).toContainText('1 update to review');

  // Opening Ideation shows the update once with its arrow; afterwards it only glows until resolved.
  await ideation.click();
  const update = page.getByRole('list', { name: 'Updates from later phases' }).getByRole('listitem');
  await expect(update).toContainText('↖ updated');
  await expect(update).toContainText('Design agencies');
  await expect(ideation).toHaveAttribute('data-indicator', 'glow');
  await expect(ideation.locator('.rail-updated')).toHaveCount(0);
  expect(await seriousViolations(page)).toEqual([]);

  await update.getByRole('button', { name: 'Accept update' }).click();
  await expect(page.getByRole('list', { name: 'Updates from later phases' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Product vision and intent' })).toContainText('Design agencies');
  await expect(ideation).toHaveAttribute('data-indicator', 'resolved');
  await expect(ideation).toContainText('updates reviewed');
});

test('interview: works at phone width without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startProject(page, 'interview-phone');
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('What problem does it solve');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('Skipped this one');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await seriousViolations(page)).toEqual([]);
});
