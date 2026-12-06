import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// U8 release journeys: one per audience, end to end through the running workbench.

async function axeClean(page: Page) {
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  expect(results.violations.map(({ id, nodes }) => id + ': ' + nodes.map((node) => node.target.join(' ')).join(', '))).toEqual([]);
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test('founder: from a blank workbench to a framed study and its next step, by keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Make better product decisions.' })).toBeVisible();
  await page.getByRole('link', { name: 'Start research' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#studio\/frame$/);
  await expect(page.getByLabel('Bearer credential')).toHaveCount(0);

  await page.goto('/#studio');
  await page.locator('.study-questions').getByRole('button').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Decision', level: 2 })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.type('Decide whether to simplify checkout');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Decide whether to simplify checkout', level: 1 })).toBeVisible();

  await page.locator('.study-questions').getByRole('button', { name: /web journey/ }).click();
  await page.getByLabel('Which web journey does the decision affect?').fill('Checkout');
  await page.getByRole('button', { name: 'Save journey' }).click();
  await expect(page.locator('.study-next')).toContainText('Pin the codebase');

  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox', { name: 'Search Userly' }).fill('impact');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Product impact', level: 1 })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Trace from intent to outcome' })).toContainText('Decide whether to simplify checkout');
  await axeClean(page);
});

test('researcher: drafts research, sees consent and contradictions, and versions the plan', async ({ page }) => {
  await page.goto('/#studio/frame');
  await page.getByLabel('Product', { exact: true }).fill('Storefront');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();

  await page.goto('/#studio/artifacts/survey');
  await expect(page.getByText(/No consent plan yet/)).toBeVisible();
  await page.getByRole('button', { name: 'Save draft' }).click();

  await page.goto('/#studio');
  await page.getByRole('button', { name: /Show \d+ more unknown facts/ }).click();
  await page.getByRole('button', { name: /^Consent plan/ }).click();
  await page.getByLabel(/How will you get consent/).fill('Written consent, pseudonymous IDs, deletion within 30 days');
  await page.getByRole('button', { name: 'Save consent plan' }).click();

  await page.goto('/#knowledge');
  await expect(page.getByRole('region', { name: /Contradictions/ })).toContainText('Survey guide no longer matches the brief');
  await page.getByRole('region', { name: /Contradictions/ }).getByRole('link', { name: 'Survey guide no longer matches the brief' }).click();
  await expect(page.getByText('Changed since the last version: Consent plan.')).toBeVisible();
  await expect(page.getByText(/Consent plan recorded: Written consent/)).toBeVisible();
  await page.getByRole('button', { name: 'Save new version' }).click();
  await page.getByRole('radio', { name: 'Inspect' }).check();
  await expect(page.getByRole('list', { name: 'Versions, newest first' }).getByRole('listitem')).toHaveCount(2);

  await page.goto('/#knowledge');
  await expect(page.getByRole('region', { name: /Contradictions/ })).toContainText('Saved work agrees with the brief');
  await axeClean(page);
});

test('engineer: pins code, sees where the change lands, and credentials are never persisted', async ({ page }) => {
  await page.goto('/#studio/frame');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  await page.goto('/#studio/codebase');
  await page.getByRole('button', { name: 'Load sample snapshot' }).click();
  await page.getByRole('listitem').filter({ hasText: 'app/checkout/page.tsx' }).getByRole('button', { name: /Link to journey/ }).click();

  await page.goto('/#impact');
  const trace = page.getByRole('list', { name: 'Trace from intent to outcome' });
  const lands = trace.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Where it lands', exact: true }) });
  await expect(lands).toContainText('Supported');
  await expect(lands).toContainText('app/checkout/page.tsx in example/storefront');

  const token = 'studio-e2e-credential-0001'; // the stage API's test-only author credential
  await page.goto('/#settings/workflow');
  await page.getByLabel('Study ID').fill('journey-engineer-' + Date.now().toString(36));
  await page.getByLabel('Bearer credential').fill(token);
  await page.getByLabel('Create a synthetic fixture').check();
  await page.getByLabel('Fixture name').fill('Engineer journey fixture');
  await page.getByRole('button', { name: 'Create & connect' }).click();
  await expect(page.getByRole('heading', { name: 'Engineer journey fixture' })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain(token);
  await page.getByRole('region', { name: 'Current project' }).getByRole('button', { name: /switch project/ }).click();
  await expect(page.getByRole('list', { name: 'Projects' })).toContainText('Authoritative record, connected');
});

test('every primary area works at phone width without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#studio/frame');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  for (const hash of ['#home', '#studio', '#studio/artifacts', '#knowledge', '#impact', '#library', '#settings']) {
    await page.goto('/' + hash);
    await expect(page.locator('main h1').first()).toBeVisible();
    await noOverflow(page);
  }
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Knowledge' }).click();
  await expect(page.getByRole('heading', { name: 'Intelligence map', level: 1 })).toBeVisible();
});
