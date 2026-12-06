import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('test_workspace_01', async ({ page }) => {
  await page.goto('/#G05');
  await expect(page.getByRole('heading', { name: 'Live UX', exact: true })).toBeVisible();
  await expect(page.getByText('G05 Post-POC', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'G02 Discovery & survey' }).click();
  await expect(page.getByRole('heading', { name: 'Discovery & survey', exact: true })).toBeVisible();
  await expect(page.getByText('Obtain scoped approval before publishing a survey.')).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Live UX', exact: true })).toBeVisible();

  await page.goto('/#unknown');
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '#home');
});

test('test_workspace_02', async ({ page }) => {
  await page.goto('/#G01');
  const search = page.getByRole('searchbox', { name: 'Filter specifications' });
  await search.fill('graph_view cytoscape');
  await expect(page.getByRole('status')).toHaveText('1 contract');

  await page.getByText('GRAPH_VIEW', { exact: true }).click();
  await expect(page.getByText('Users can traverse graph without relying on colour alone.')).toBeVisible();
  await expect(page.getByText('.archive/active-plan/spec/files/web/src/components/DependencyGraph.tsx.md')).toBeVisible();
  await expect(page.getByText('UI_PACKAGES, GRAPH_API')).toBeVisible();

  await search.fill('no-such-contract');
  await expect(page.getByText('No contracts match your filter.')).toBeVisible();
});

test('test_workspace_03', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Workspace', exact: true });
  await nav.getByRole('link', { name: 'Settings' }).click();
  await page.getByText('Developer reference', { exact: true }).click();
  await page.getByRole('link', { name: /^Evaluations/ }).click();
  await expect(page.getByRole('heading', { name: 'Evaluations', exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('10 cases');
  await expect(page.getByText('Runnable in browser')).toHaveCount(10);

  await nav.getByRole('link', { name: 'Library' }).click();
  await page.getByRole('link', { name: /^Research phase guide/ }).click();
  await page.getByRole('link', { name: 'G02 Discovery & survey' }).click();
  await page.getByRole('link', { name: 'View G02 evaluations' }).click();
  await expect(page.getByRole('combobox', { name: 'Evaluation suite' })).toHaveValue('G02');
  await expect(page.getByText('Requires human review')).toHaveCount(1);

  await page.getByRole('searchbox', { name: 'Filter evaluations' }).fill('CSV');
  await expect(page.getByRole('status')).toHaveText('1 case');
  await page.getByText('CSV ingestion correctness', { exact: true }).click();
  await expect(page.getByText('Research runtime required')).toBeVisible();
  await expect(page.getByText('CSV_IMPORT, RESEARCH_SCHEMA, EVIDENCE_SUMMARY')).toBeVisible();
  await expect(page.getByText(/invalid rows quarantined/)).toBeVisible();
});

test('test_workspace_04', async ({ page, request, baseURL }) => {
  const requests: { method: string; origin: string }[] = [];
  page.on('request', (outbound) => {
    requests.push({ method: outbound.method(), origin: new URL(outbound.url()).origin });
  });

  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/#library/G01');
  const g04 = page.getByRole('link', { name: 'G04 POC & usability' });
  await g04.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'POC & usability', exact: true })).toBeVisible();
  await expect(g04).toHaveAttribute('aria-current', 'page');
  expect(await page.locator('html').evaluate((root) => root.scrollWidth)).toBeLessThanOrEqual(375);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every(({ method, origin }) => method === 'GET' && origin === baseURL)).toBe(true);

  const archive = await request.get('/.archive/originals/plans/sensai-uiux-spec.zip');
  expect(archive.status()).toBe(404);
  expect((await request.get('/.archive/active-plan/spec/manifest.json')).status()).toBe(404);
});

test('test_workspace_05', async ({ page }) => {
  await page.goto('/#project/intake');
  await expect(page.getByText(/Still needed/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Methods and sampling' })).toHaveCount(0);

  const context = {
    project: 'storefront-study',
    product: 'Storefront',
    decision: 'Decide whether to simplify checkout',
    research_questions: ['Where does checkout become unclear?'],
    audience: ['First-time shoppers', 'Returning shoppers'],
    research_type: 'discovery',
    constraints: ['Moderated web sessions'],
    privacy_posture: 'Separate consent and store pseudonymous notes',
  };
  await page.getByLabel('Study ID').fill(context.project);
  await page.getByLabel('Product', { exact: true }).fill(context.product);
  await page.getByLabel('Decision to inform').fill(context.decision);
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByLabel('Research type').selectOption(context.research_type);
  await page.getByLabel('Research questions').fill(context.research_questions.join('\n'));
  await page.getByLabel('Audience segments').fill(context.audience.join('\n'));
  await page.getByLabel('Constraints').fill(context.constraints.join('\n'));
  await page.getByLabel('Privacy and consent plan').fill(context.privacy_posture);
  await page.getByRole('button', { name: 'Save research intake' }).click();

  await expect(page.getByRole('heading', { name: 'Methods and sampling' })).toBeVisible();
  await expect(page.getByText('Stakeholder interviews', { exact: true })).toBeVisible();
  await expect(page.getByText(/stakeholder-interviews: 24 planned.*Guest, Bunce & Johnson/)).toBeVisible();
  const pendingDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download context.json' }).click();
  const download = await pendingDownload;
  expect(download.suggestedFilename()).toBe('context.json');
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))).toMatchObject(context);
});

test('test_workspace_06', async ({ page }) => {
  await page.goto('/#project/intake');
  await page.getByLabel('Product', { exact: true }).fill('Storefront');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByLabel('Hypotheses').fill('A shorter form reduces friction.');
  await page.getByRole('button', { name: 'Save research intake' }).click();

  await page.goto('/#project/repository');
  await page.getByRole('button', { name: 'Load sample snapshot' }).click();
  await expect(page.getByText('example/storefront', { exact: true }).first()).toBeVisible();
  const fileRow = page.getByRole('listitem').filter({ hasText: 'app/checkout/page.tsx' });
  await fileRow.getByRole('button', { name: 'Link to journey' }).click();

  await page.goto('/#project/graph');
  const selected = page.getByRole('region', { name: 'Selected graph node' });
  await page.getByRole('button', { name: /^Code/ }).click();
  await expect(selected).toContainText('app/checkout/page.tsx');
  await expect(selected).toContainText('Synthetic fixture');
  await page.getByRole('button', { name: /^Evidence/ }).click();
  await expect(selected).toContainText('Participant evidence pending');

  await page.goto('/#project/drafts');
  const library = page.getByRole('complementary', { name: 'Artifact library' });
  await library.getByRole('button', { name: /^Decision memo/ }).click();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.reload();
  await library.getByRole('button', { name: /^Decision memo/ }).click();
  await expect(library.getByRole('button', { name: /^Decision memo/ })).toContainText('Current inputs');
  await expect(page.getByText('A plan, not evidence. Saved 1 time.')).toBeVisible();

  await page.goto('/#project/intake');
  await page.getByLabel('Decision to inform').fill('Decide whether to change cart review');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  await page.goto('/#project/drafts/decision');
  await expect(library.getByRole('button', { name: /^Decision memo/ })).toContainText('Inputs changed');
  await expect(page.getByText('Changed since the last version: Decision.')).toBeVisible();
  await page.getByRole('radio', { name: 'Explore' }).check();
  await expect(page.getByText('Decision: Decide whether to simplify checkout')).toBeVisible();
  await page.getByRole('radio', { name: 'Inspect' }).check();
  await expect(page.getByRole('list', { name: 'Versions, newest first' })).toContainText('Inputs changed since: Decision');
  await page.getByRole('button', { name: 'Save new version' }).click();
  await expect(library.getByRole('button', { name: /^Decision memo/ })).toContainText('2 versions');
});

test('test_workspace_07', async ({ page }) => {
  const githubRequests: string[] = [];
  await page.route('https://api.github.com/**', async (route) => {
    githubRequests.push(route.request().url());
    await route.abort();
  });

  await page.goto('/#project/repository');
  await page.getByLabel('GitHub repository').fill('user/repo');
  await page.getByLabel('Commit SHA').fill('a'.repeat(40));
  await expect(page.getByRole('checkbox', { name: /I authorise read-only access/ })).not.toBeChecked();
  const capture = page.getByRole('button', { name: 'Capture pinned snapshot' });
  await capture.evaluate((button) => {
    const form = button.closest('form');
    if (!form) throw new Error('The capture action requires a form.');
    form.requestSubmit();
  });
  await expect(page.getByRole('alert')).toContainText(/confirm read-only scope/i);

  await page.goto('/#project/validate');
  const markdown = [
    '---', 'project: storefront-study', 'artifact: brief', 'version: 1', 'author: tester', 'derived_from: [intake]', '---',
    '# Research brief',
    '## Decision', '- Assess progress [E01]',
    '## Research questions', '- Where does checkout become unclear?',
    '## Audience',
    '## Method', '- Evaluate the checkout journey.',
    '## Evidence',
    '## Assumptions',
    '## Risks and ethics', '- Ask for consent before collecting feedback.',
    '## Open questions', '- What remains unclear?',
  ].join('\n');
  await page.getByLabel('Brief Markdown').setInputFiles({
    name: 'brief.md', mimeType: 'text/markdown', buffer: Buffer.from(markdown),
  });
  await page.getByLabel('Evidence JSON').setInputFiles({
    name: 'evidence.json', mimeType: 'application/json', buffer: Buffer.from('[]'),
  });
  await page.getByRole('button', { name: 'Validate locally' }).click();
  await expect(page.getByText('CITATION_UNRESOLVED', { exact: true })).toBeVisible();
  await expect(page.getByText('SECTION_MISSING', { exact: true })).toHaveCount(0);
  expect(githubRequests).toEqual([]);
});

test('test_workspace_08', async ({ page }) => {
  const repo = 'user/repo';
  const api = `https://api.github.com/repos/${repo}/git`;
  const first = { commit: 'a'.repeat(40), tree: 'c'.repeat(40), blob: 'e'.repeat(40) };
  const second = { commit: 'b'.repeat(40), tree: 'd'.repeat(40), blob: 'f'.repeat(40) };
  const checkout = 'app/checkout/page.tsx';
  const requests: { method: string; url: string }[] = [];
  const file = (path: string, sha: string, mode = '100644') => ({ path, sha, mode, type: 'blob' });

  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request();
    const url = request.url();
    requests.push({ method: request.method(), url });
    const commit = [first, second].find((item) => url === `${api}/commits/${item.commit}`);
    const tree = [first, second].find((item) => url === `${api}/trees/${item.tree}?recursive=1`);
    const headers = { 'access-control-allow-origin': '*' };

    if (commit) {
      await route.fulfill({ headers, json: { sha: commit.commit, tree: { sha: commit.tree } } });
    } else if (tree) {
      await route.fulfill({
        headers,
        json: {
          sha: tree.tree,
          truncated: false,
          tree: [file(checkout, tree.blob), file('.env', '3'.repeat(40)), file('checkout-link', '4'.repeat(40), '120000')],
        },
      });
    } else {
      await route.abort();
    }
  });

  await page.goto('/#project/intake');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  await page.goto('/#project/repository');
  await page.getByLabel('GitHub repository').fill(repo);

  async function capture(commit: string) {
    await page.getByLabel('Commit SHA').fill(commit);
    await page.getByRole('checkbox', { name: /I authorise read-only access/ }).check();
    await page.getByRole('button', { name: 'Capture pinned snapshot' }).click();
    const inventory = page.getByRole('region', { name: 'File inventory' });
    await expect(inventory.getByText(commit, { exact: true })).toBeVisible();
    await expect(inventory.getByRole('link', { name: checkout })).toHaveAttribute(
      'href', `https://github.com/${repo}/blob/${commit}/${checkout}`,
    );
    await expect(inventory.getByText('.env', { exact: true })).toHaveCount(0);
    await expect(inventory.getByText('checkout-link', { exact: true })).toHaveCount(0);
  }

  await capture(first.commit);
  await page.getByRole('button', { name: `Link to journey: ${checkout}` }).click();
  await expect(page.getByRole('button', { name: `Linked ${checkout}` })).toBeDisabled();
  await capture(second.commit);
  await expect(page.getByRole('button', { name: `Link to journey: ${checkout}` })).toBeEnabled();

  const history = page.getByRole('region', { name: 'Revision history' });
  await expect(history.getByRole('listitem').filter({ hasText: first.commit.slice(0, 12) })).toContainText('Previous');
  await expect(history.getByRole('listitem').filter({ hasText: second.commit.slice(0, 12) })).toContainText('Current');
  await page.goto('/#project/graph');
  await page.getByRole('button', { name: /^Code/ }).click();
  await expect(page.getByRole('region', { name: 'Selected graph node' })).toContainText('Component unmapped');
  expect(requests).toEqual([
    { method: 'GET', url: `${api}/commits/${first.commit}` },
    { method: 'GET', url: `${api}/trees/${first.tree}?recursive=1` },
    { method: 'GET', url: `${api}/commits/${second.commit}` },
    { method: 'GET', url: `${api}/trees/${second.tree}?recursive=1` },
  ]);
});

test('test_workspace_09', async ({ page }) => {
  await page.goto('/#G01');
  await page.getByRole('link', { name: 'Read gate policy' }).click();
  await expect(page.getByRole('heading', { name: 'Gate policy', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Five phase policies/ })).toBeVisible();
  await page.getByRole('link', { name: 'Open decisions', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'First repository, segment and journey' })).toBeVisible();

  await page.getByRole('link', { name: 'Dependencies', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Filter contracts' }).fill('GATES');
  await page.getByRole('link', { name: /^GATES\s/ }).click();
  await expect(page.getByRole('heading', { name: 'GATES', exact: true })).toBeVisible();
  await page.getByRole('region', { name: 'Prerequisites' }).getByRole('link', { name: 'GATE_POLICY' }).click();
  await expect(page.getByRole('heading', { name: 'GATE_POLICY', exact: true })).toBeVisible();

  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Settings' }).click();
  await page.getByText('Developer reference', { exact: true }).click();
  await page.getByRole('link', { name: /^Evaluations/ }).click();
  await page.getByRole('combobox', { name: 'Evaluation suite' }).selectOption('ADDON');
  await expect(page.getByRole('status')).toHaveText('45 cases');
  await expect(page.getByText('EV-G00-01', { exact: true })).toBeVisible();
  await expect(page.getByText('EV-WORKSPACE-01', { exact: true })).toHaveCount(0);
});

test('test_workspace_10', async ({ page }) => {
  await page.goto('/#plan/files');
  const group = page.getByRole('combobox', { name: 'File group' });
  const filter = page.getByRole('searchbox', { name: 'Filter files' });
  await group.selectOption('Claude agents');
  await filter.fill('research-supervisor');
  await page.getByRole('link', { name: '.claude/agents/research-supervisor.md', exact: true }).click();
  await expect(page.getByRole('article', { name: '.claude/agents/research-supervisor.md' })).toContainText('Coordinate implementation and review evidence gates');

  await group.selectOption('Codex skills');
  await filter.fill('ux-plan');
  await page.getByRole('link', { name: '.agents/skills/ux-plan/SKILL.md', exact: true }).click();
  await expect(page.getByRole('article', { name: '.agents/skills/ux-plan/SKILL.md' })).toContainText('Show the next dependency-ready implementation work');

  await group.selectOption('Claude commands');
  await page.getByRole('link', { name: '.claude/commands/ux-plan.md', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('article', { name: '.claude/commands/ux-plan.md' })).toContainText('Dependency IDs:');
});
