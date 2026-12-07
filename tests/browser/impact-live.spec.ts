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
  return (await response.json()) as { entry: { outcome: { artifactId?: string; digest?: string } } };
}

const experiment = {
  hypothesis: 'Fixture participants complete the task', alternatives: ['Alternate flow'],
  measure: { name: 'Completion', measure: 'Fixture count', baseline: null, threshold: 1, direction: 'at_least' },
  method: 'Review fixture responses', evidenceStrategy: 'Count eligible responses', decisionIfUnsupported: 'Revisit the flow',
};

test('the recorded timeline pages through the whole journal', async ({ page }) => {
  const project = 'impact-timeline';
  await connect(page, project);
  let current = await command(page, project, 0, 'ideation', 'draft_research_intent', intent);
  for (let revision = 1; revision <= 11; revision += 1) {
    current = await command(page, project, revision, 'ideation', 'revise_artifact', {
      artifactId: current.entry.outcome.artifactId, digest: current.entry.outcome.digest, rationale: 'Timeline revision ' + revision,
      replacement: { ...intent, decision: 'Choose a checkout flow, take ' + revision },
    });
  }
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Product impact' }).click();
  const activity = page.getByRole('region', { name: 'Recorded activity' });
  await expect(activity.getByRole('listitem')).toHaveCount(10);
  await activity.getByRole('button', { name: 'Show more activity' }).click();
  await expect(activity.getByRole('listitem')).toHaveCount(12);
  await expect(activity.getByRole('button', { name: 'Show more activity' })).toHaveCount(0);
  await expect(activity.getByRole('listitem').last()).toContainText('Revision 12');
});

test('outcomes are recorded by hand against the reviewed target and read as association', async ({ page }) => {
  const project = 'impact-outcome';
  await connect(page, project);
  const drafted = await command(page, project, 0, 'pmf', 'draft_experiment', experiment);
  const review = await page.request.post('/api/v1/projects/' + project + '/commands', {
    headers: { Authorization: 'Bearer studio-e2e-reviewer-0001' },
    data: { key: 'impact-live-review', expectedRevision: 1, phase: 'pmf', action: 'approve_experiment_plan', inputs: [],
      data: { artifactId: drafted.entry.outcome.artifactId, digest: drafted.entry.outcome.digest, rationale: 'Independent review' } },
  });
  expect(review.status()).toBe(200);

  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Product impact' }).click();
  const recorded = page.getByRole('list', { name: 'Recorded trace from intent to outcome' });
  const step = (name: string) => recorded.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();
  await recorded.getByRole('button', { name: 'Delivery' }).click();
  await expect(step('Delivery').getByRole('region', { name: 'Delivery records' })).toContainText('No handoff, build or deployment is recorded yet.');
  await recorded.getByRole('button', { name: 'Measured outcome' }).click();
  const outcome = step('Measured outcome').getByRole('region', { name: 'Outcome measurements' });
  await expect(outcome).toContainText('Nothing is measured yet.');
  await expect(outcome).toContainText('Completion: at least 1 (Fixture count). Baseline: not recorded.');

  const form = outcome.getByRole('form', { name: 'Record a measurement' });
  await form.getByRole('button', { name: 'Record measurement' }).click();
  await expect(form.getByRole('alert')).toContainText('Enter the measured value as a number.');
  await form.getByLabel('Measured value').fill('0');
  await form.getByLabel('Period start').fill('2026-01-01');
  await form.getByLabel('Period end').fill('2026-01-08');
  await form.getByLabel('Limitations (one per line)').fill('Synthetic count');
  await form.getByRole('button', { name: 'Record measurement' }).click();

  const updated = step('Measured outcome').getByRole('region', { name: 'Outcome measurements' });
  await expect(updated).toContainText('The latest value misses the target.');
  await expect(updated.getByRole('heading', { name: 'The latest value misses the target.' })).toBeFocused();
  await expect(updated).toContainText('Association, not cause');
  await expect(updated).toContainText('One measurement is not a trend.');
  await expect(updated.getByRole('link', { name: 'Plan what to revisit' })).toHaveAttribute('href', '#impact/propagate');
  await expect(step('Measured outcome')).toContainText('Contradicted by evidence');

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

test('change propagation previews impact, then shows confirmed invalidation without rewriting history', async ({ page }) => {
  const project = 'impact-change';
  await connect(page, project);
  const drafted = await command(page, project, 0, 'ideation', 'draft_research_intent', intent);
  await command(page, project, 1, 'pmf', 'draft_experiment', experiment);
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Product impact' }).click();
  const recorded = page.getByRole('list', { name: 'Recorded trace from intent to outcome' });
  const step = (name: string) => recorded.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();

  // Highlighting follows recorded dependencies on hover and on keyboard focus.
  await step('Product intent').hover();
  await expect(step('Assumptions')).toHaveAttribute('data-related', 'downstream');
  await step('Assumptions').getByRole('heading', { name: 'Assumptions' }).focus();
  await expect(step('Product intent')).toHaveAttribute('data-related', 'upstream');

  const intentId = drafted.entry.outcome.artifactId!;
  await step('Product intent').getByRole('button', { name: 'What would a change to ' + intentId + ' affect?' }).click();
  const preview = step('Product intent').getByRole('group', { name: 'Change propagation for ' + intentId });
  await expect(preview).toContainText('Would be affected');
  await expect(preview).toContainText('pmf experiment');
  await expect(preview).toContainText('independent human reviewer');
  await expect(page.locator('.recorded-invalidation')).toHaveCount(0);

  await command(page, project, 2, 'ideation', 'revise_artifact', {
    artifactId: intentId, digest: drafted.entry.outcome.digest, rationale: 'The decision changed.',
    replacement: { ...intent, decision: 'Choose a checkout flow for returning customers' },
  });
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.locator('.recorded-invalidation')).toContainText('Earlier versions are kept');
  await expect(step('Assumptions')).toContainText('Out of date');
  await step('Product intent').getByRole('button', { name: 'What changed in this revision?' }).click();
  await expect(step('Product intent')).toContainText('decision changed');
  await expect(step('Product intent')).toContainText('which is kept');
  await expect(step('Product intent')).not.toContainText('returning customers');

  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

test('asking about a step returns a grounded, untrusted answer and survives cancel and failure', async ({ page }) => {
  const project = 'impact-ask';
  await connect(page, project);
  await command(page, project, 0, 'ideation', 'draft_research_intent', intent);
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Product impact' }).click();
  const ask = page.getByRole('region', { name: 'Ask about Product intent' });
  await expect(ask).toContainText('Not asked yet.');
  await expect(ask).toContainText('Compare versions: not available');
  await ask.getByText('What is sent').click();
  await expect(ask).toContainText('Never sent: artifact contents');

  await ask.getByRole('button', { name: 'Explain this step' }).click();
  await expect(ask.getByRole('status')).toHaveText(/Answered\. Untrusted/);
  await expect(ask).toContainText('Observation');
  await expect(ask.getByRole('link', { name: 'Product intent' }).first()).toHaveAttribute('href', '#impact/trace/intent');
  await expect(ask).toContainText('Composed deterministically from recorded states');

  // Cancelling an in-flight request returns to "not asked" and keeps the earlier answer visible.
  let release: () => void = () => {};
  await page.route('**/impact/intent/intelligence', async (route) => {
    await new Promise<void>((resolve) => { release = resolve; });
    await route.continue().catch(() => {});
  });
  await ask.getByRole('button', { name: 'Challenge this step' }).click();
  await expect(ask.getByRole('status')).toHaveText('Asking the workflow service…');
  await expect(ask).toContainText('Previous answer');
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(ask.getByRole('status')).toHaveText('Cancelled. Nothing was saved.');
  release();
  await page.unroute('**/impact/intent/intelligence');

  // An interrupted request fails with a plain message and can be retried.
  await page.route('**/impact/intent/intelligence', (route) => route.abort());
  await ask.getByRole('button', { name: 'What can I do next?' }).click();
  await expect(ask.getByRole('status')).toContainText('Could not reach the local workflow API');
  await page.unroute('**/impact/intent/intelligence');
  await ask.getByRole('button', { name: 'Try again' }).click();
  await expect(ask.getByRole('status')).toHaveText(/Answered\. Untrusted/);

  await expect(page.getByRole('region', { name: 'Recorded activity' })).toContainText('Draft research intent');
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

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
