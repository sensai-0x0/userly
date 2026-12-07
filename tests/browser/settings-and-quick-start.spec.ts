import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const groups = {
  Repository: ['GitHub'],
  Recruitment: ['Attio', 'Brevo', 'Tally'],
  Interviews: ['Cal.com', 'Google Meet', 'Koji', 'tl;dv'],
  'AI & analytics': ['Claude', 'PostHog'],
  'Publishing & automation': ['Notion', 'Make'],
};

function providerRow(page: Page, name: string) {
  return page.getByRole('tabpanel').locator('details').filter({ has: page.getByText(name, { exact: true }) });
}

test('settings shares preferences and opens the provider guides in a keyboard-accessible modal', async ({ page }) => {
  await page.goto('/#settings');
  const reduceMotion = page.getByRole('switch', { name: 'Reduce motion' });
  await reduceMotion.check();
  await page.getByRole('link', { name: 'Application', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'API keys' })).toBeVisible();
  const manage = page.getByRole('link', { name: 'Manage integrations' });
  await manage.click();
  const dialog = page.getByRole('dialog', { name: 'Integrations' });
  await expect(dialog).toBeVisible();
  const github = providerRow(page, 'GitHub');
  await expect(github).toHaveAttribute('data-active', 'true');
  const repository = dialog.getByRole('tab', { name: 'Repository' });
  await repository.focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('tab', { name: 'Recruitment' })).toBeFocused();
  const attio = providerRow(page, 'Attio');
  const brevo = providerRow(page, 'Brevo');
  await attio.locator('summary').click();
  await expect(attio.getByRole('heading', { name: 'About Attio' })).toBeVisible();
  await expect(attio.getByText(/CRM for managing research participants/)).toBeVisible();
  await expect(brevo.locator('.integration-name')).toHaveCSS('filter', 'blur(1.15px)');
  await brevo.locator('summary').click();
  await expect(brevo.getByRole('heading', { name: 'About Brevo' })).toBeVisible();
  await expect(attio.getByRole('heading', { name: 'About Attio' })).toBeHidden();
  for (const [group, names] of Object.entries(groups)) {
    await dialog.getByRole('tab', { name: group }).click();
    for (const name of names) {
      const row = providerRow(page, name);
      if (await row.getAttribute('open') === null) await row.locator('summary').click();
      await expect(row.getByRole('heading', { name: 'About ' + name })).toBeVisible();
      await expect(row.getByRole('link', { name: /official/i })).toHaveAttribute('href', /^https:\/\//);
    }
  }
  expect((await new AxeBuilder({ page }).include('.integrations-modal').analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(manage).toBeFocused();
  await page.getByRole('link', { name: 'User', exact: true }).click();
  await page.reload();
  await expect(reduceMotion).toBeChecked();
});

test('Quick Start shows every stage and keeps example transformations and research data separate', async ({ page }) => {
  await page.goto('/#home');
  await page.getByRole('link', { name: 'Quick Start', exact: true }).click();
  const steps = ['Discovery', 'PMF', 'POC', 'Usability', 'Deployment'];
  const transformed = page.locator('.enhancement-columns [data-preview]');
  const wand = page.getByRole('button', { name: /Enhance with AI/ });
  await expect(transformed).toHaveText('Transformed draft');
  await wand.click();
  await expect(transformed).toContainText('first-time shoppers');
  for (const stage of steps) {
    await page.getByRole('button', { name: 'Continue to ' + stage }).click();
    await expect(page.getByRole('dialog', { name: 'Opening ' + stage + '…' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Demo stages' }).locator('[aria-current]')).toHaveText(stage);
    await expect(transformed).toHaveText('Transformed draft');
    await wand.click();
    await expect(transformed.locator('.enhancement-text')).not.toBeEmpty();
  }
  await page.getByRole('radio', { name: 'Propose a limited pilot' }).check();
  await page.getByRole('button', { name: 'Finish experiment' }).click();
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible();
  await expect(page.getByText('Your research workspace is unchanged.', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Exit demo' }).click();
  await expect(page.getByRole('heading', { name: 'Frame the decision this study informs' })).toBeVisible();
});

test('Studio enhancement is explicit and stays attached to the original stage revision', async ({ page }) => {
  await page.goto('/#studio/ideation');
  await page.getByText('Connect with a credential', { exact: true }).click();
  await page.getByLabel('Study ID').fill('enhancement-' + Date.now().toString(36));
  await page.getByLabel('Bearer credential').fill('studio-e2e-credential-0001');
  await page.getByLabel('Create a synthetic fixture').check();
  await page.getByLabel('Fixture name').fill('Enhancement test fixture');
  await page.getByRole('button', { name: 'Create & connect' }).click();
  await page.getByRole('button', { name: 'Start documentation' }).click();
  const form = page.locator('form.studio-questions');
  await expect(form).toBeVisible();
  for (const field of await form.locator('textarea').all()) await field.fill('Synthetic fixture detail for the experiment.');
  await page.getByRole('button', { name: 'Save answers' }).click();
  const doc = page.getByRole('region', { name: 'Product vision and intent' });
  const original = doc.locator('.studio-body').first();
  const preview = doc.locator('[data-preview]').first();
  // Comparison columns appear only once a preview exists; before that each section reads as usual.
  await expect(doc.locator('[data-preview]')).toHaveCount(0);
  const originalText = await original.innerText();
  await doc.getByRole('button', { name: /Enhance with AI/ }).click();
  await expect(preview).toContainText('Preview of fixture section');
  expect(await original.innerText()).toBe(originalText);
  const lifecycle = page.getByRole('navigation', { name: 'Research lifecycle' });
  await lifecycle.getByRole('link', { name: /Discovery/ }).click();
  await expect(doc).toBeHidden();
  await lifecycle.getByRole('link', { name: /Ideation/ }).click();
  await expect(preview).toContainText('Preview of fixture section');
  expect(await original.innerText()).toBe(originalText);
});
