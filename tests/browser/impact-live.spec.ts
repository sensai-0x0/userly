import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// v1.1 FE-02: the recorded trace reads the connected workflow service, opens artifacts in the
// existing lineage view, loads step lineage, and refreshes to the current revision.
const token = 'studio-e2e-credential-0001';
const intent = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};

async function connect(page: Page, project: string) {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill(project);
  await page.getByLabel('Bearer credential').fill(token);
  await page.getByLabel('Create a synthetic fixture').check();
  await page.getByLabel('Fixture name').fill('Impact live fixture');
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { name: 'Product strategist' })).toBeVisible();
}

async function command(page: Page, project: string, revision: number, phase: string, action: string, data: unknown) {
  const response = await page.request.post('/api/v1/projects/' + project + '/commands', {
    headers: { Authorization: 'Bearer ' + token },
    data: { key: 'impact-live-' + revision, expectedRevision: revision, phase, action, data, inputs: [] },
  });
  expect(response.status()).toBe(200);
  return (await response.json()) as { entry: { outcome: { artifactId?: string } } };
}

test('the recorded trace follows the connected project and opens its artifacts', async ({ page }) => {
  const project = 'impact-live';
  await connect(page, project);
  const written = await command(page, project, 0, 'ideation', 'draft_research_intent', intent);
  const artifactId = written.entry.outcome.artifactId!;

  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Product impact' }).click();
  const recorded = page.getByRole('list', { name: 'Recorded trace from intent to outcome' });
  const step = (name: string) => recorded.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();
  await expect(page.getByText('Workflow service · ' + project)).toBeVisible();
  await expect(page.getByLabel('Preview a synthetic fixture')).toHaveCount(0);
  await expect(step('Product intent')).toContainText('Waiting for review');

  await step('Product intent').getByRole('button', { name: 'Show what these artifacts use and feed' }).click();
  await expect(step('Product intent')).toContainText('Uses no recorded inputs.');

  await command(page, project, 1, 'pmf', 'draft_experiment', {
    hypothesis: 'Fixture participants complete the task', alternatives: ['Alternate flow'],
    measure: { name: 'Completion', measure: 'Fixture count', baseline: null, threshold: 1, direction: 'at_least' },
    method: 'Review fixture responses', evidenceStrategy: 'Count eligible responses', decisionIfUnsupported: 'Revisit the flow',
  });
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText(/Workflow service · impact-live · revision 2/)).toBeVisible();
  await expect(step('Assumptions')).toContainText('Waiting for review');

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);

  await step('Product intent').getByRole('link', { name: artifactId }).click();
  await expect(page).toHaveURL(new RegExp('#settings/workflow/artifacts/' + artifactId + '$'));
  await expect(page.getByRole('heading', { name: 'Lineage for ' + artifactId })).toBeVisible();
});
