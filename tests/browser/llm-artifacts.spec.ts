import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const token = 'studio-e2e-credential-0001';

async function connect(page: Page, project: string, create = false) {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill(project);
  await page.getByLabel('Bearer credential').fill(token);
  if (create) {
    await page.getByLabel('Create a synthetic fixture').check();
    await page.getByLabel('Fixture name').fill('Artifact verification fixture');
  }
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { name: 'Product strategist' })).toBeVisible();
}

async function finishIdeation(page: Page, project: string) {
  await connect(page, project, true);
  await page.getByRole('button', { name: 'Start documentation' }).click();
  await page.getByLabel('What problem does it solve, and for whom?').fill('Research teams lose context between studies.');
  await page.getByLabel('Who is the primary intended audience?').fill('Product researchers');
  await page.getByLabel('What are the measurable objectives for the next stage?').fill('Validate the problem with synthetic study data.');
  await page.getByRole('button', { name: 'Save answers' }).click();
  await expect(page.getByRole('heading', { name: 'Product vision and intent', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reopen for revision' }).click();
}

test('FE-06/07: artifact editing preserves structured content and source revisions after reload', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const project = 'llm-artifact-' + Date.now().toString(36);
  const imageRequests: string[] = [];
  await page.route('https://artifact.example.invalid/**', (route) => {
    imageRequests.push(route.request().url());
    return route.abort();
  });
  await finishIdeation(page, project);
  const section = page.getByRole('article', { name: 'Problem statement' });
  const edit = section.getByRole('button', { name: 'Edit', exact: true });
  const editor = section.getByRole('textbox', { name: 'Edit Problem statement' });
  await edit.focus();
  await edit.press('Enter');
  await expect(editor).toBeFocused();
  await editor.fill([
    '**Synthetic research note**', '', '- Keep the dated decision', '- Record missing evidence', '',
    '<div>Unexpected HTML</div>', '', '![Remote evidence](https://artifact.example.invalid/image.png)', '',
    '[Invalid link](javascript:void(0))',
  ].join('\n'));
  await section.getByRole('button', { name: 'Save section' }).click();
  await expect(section.getByRole('status')).toHaveText('Section saved.');
  await expect(edit).toBeFocused();
  await expect(section.getByText('Synthetic research note')).toHaveJSProperty('tagName', 'STRONG');
  await expect(section.getByRole('listitem')).toHaveCount(2);
  await expect(section.getByText('Unexpected HTML')).toHaveCount(0);
  await expect(section.getByRole('img')).toHaveCount(0);
  await expect(section.getByRole('link', { name: 'Invalid link' })).toHaveCount(0);
  expect(imageRequests).toEqual([]);

  await page.reload();
  await connect(page, project);
  await expect(section.getByText('Synthetic research note')).toBeVisible();
  await page.getByText('Context, evidence and activity', { exact: true }).click();
  await page.getByText(/^Section sources/).click();
  await expect(page.getByText(/Intended audience · version 1/).first()).toBeVisible();
  await page.getByText('Evidence references (0)', { exact: true }).click();
  await expect(page.getByText('No observed evidence is linked to this document.')).toBeVisible();

  const axe = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(axe.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical').map(({ id }) => id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await section.screenshot({ path: testInfo.outputPath('artifact-mobile.png') });

  await page.getByRole('button', { name: 'Mark complete' }).click();
  await page.getByRole('navigation', { name: 'Research lifecycle' }).getByRole('link', { name: /Discovery/ }).click();
  await page.getByRole('button', { name: 'Start documentation' }).click();
  await page.getByLabel('Which user journey matters most right now?').fill('Review a synthetic study decision.');
  await page.getByLabel('What do you most need to learn from users?').fill('Which evidence is available to reviewers?');
  await page.getByRole('button', { name: 'Save answers' }).click();
  await expect(page.getByRole('heading', { name: 'Discovery research brief', exact: true })).toBeVisible();
  await page.getByText('Context, evidence and activity', { exact: true }).click();
  await page.getByText(/^Section sources/).click();
  const source = page.getByRole('listitem').filter({ hasText: 'Product vision and intent · revision 2' }).first();
  const exactRevision = page.waitForResponse((response) => response.url().endsWith('/stages/ideation/document/2'));
  const disclosure = source.getByText('Inspect source', { exact: true });
  await disclosure.focus();
  await disclosure.press('Enter');
  expect((await exactRevision).ok()).toBe(true);
  await expect(disclosure).toBeFocused();
  await expect(source.getByRole('link', { name: 'Open Ideation stage' })).toBeVisible();
});

test('FE-06: a competing save retains both revisions and leaves a reviewable history', async ({ page }) => {
  const project = 'llm-conflict-' + Date.now().toString(36);
  await finishIdeation(page, project);
  const section = page.getByRole('article', { name: 'Problem statement' });
  await section.getByRole('button', { name: 'Edit', exact: true }).click();
  const editor = section.getByRole('textbox', { name: 'Edit Problem statement' });
  await editor.fill('My synthetic edit.');
  const competing = await page.request.put('/api/v1/projects/' + project + '/stages/ideation/sections/problem_statement', {
    headers: { Authorization: 'Bearer ' + token },
    data: { expectedDocumentRevision: 1, body: 'A competing synthetic edit.' },
  });
  expect(competing.ok()).toBeTruthy();
  await expect(section.getByText(/Your draft began on revision 1/)).toBeVisible();
  await expect(editor).toHaveValue('My synthetic edit.');

  const rejected = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().endsWith('/problem_statement'));
  await section.getByRole('button', { name: 'Save section' }).click();
  expect((await rejected).status()).toBe(409);
  const conflict = page.getByRole('region', { name: 'Two versions were saved at the same time' });
  await expect(conflict.getByText('A competing synthetic edit.')).toBeVisible();
  await expect(conflict.getByText('My synthetic edit.')).toBeVisible();
  await conflict.getByRole('button', { name: 'Keep revision 2' }).click();
  await expect(conflict).toHaveCount(0);
  await expect(editor).toHaveValue('My synthetic edit.');
  await section.getByRole('button', { name: 'Discard changes' }).click();
  await expect(section.getByText('A competing synthetic edit.')).toBeVisible();

  await page.getByText('Compare saved revisions', { exact: true }).click();
  await page.getByLabel('Revision to compare').selectOption('3');
  await expect(page.locator('.studio-compare').getByText('My synthetic edit.')).toBeVisible();
});
