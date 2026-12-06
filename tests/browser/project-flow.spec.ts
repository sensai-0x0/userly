import { expect, test } from '@playwright/test';

test('the shell reveals tools, next steps and the project map as the project takes shape', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Workspace', exact: true });
  await expect(page.getByRole('region', { name: 'Current project' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Intelligence map/ })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Frame the decision this study informs', level: 1 })).toBeVisible();
  await expect(page.locator('.study-next').getByRole('link', { name: 'Frame the study', exact: true })).toHaveAttribute('href', '#studio/frame');
  const views = page.getByRole('navigation', { name: 'Studio views' });
  await expect(views.getByRole('link', { name: 'Research intake' })).toBeVisible();
  await expect(views.getByRole('link', { name: 'Research drafts' })).toHaveCount(0);
  await expect(page.getByText('Research drafts opens once you frame the study.')).toBeVisible();

  await views.getByRole('link', { name: 'Research intake' }).click();
  await page.getByLabel('Product', { exact: true }).fill('Storefront');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();

  const summary = page.getByRole('region', { name: 'Current project' });
  await expect(summary).toContainText('Storefront');
  await expect(summary).toContainText('1 of 8 steps');
  await expect(views.getByRole('link', { name: 'Research drafts' })).toBeVisible();

  await page.getByRole('list', { name: 'Steps in this view' }).getByRole('link', { name: /Frame the study/ }).focus();
  await expect(page.getByRole('tooltip')).toContainText('Decision and journey saved.');

  await page.locator('.app-toast').getByRole('link', { name: 'Next: Pin the codebase' }).click();
  await expect(page.getByRole('heading', { name: 'Repository snapshot', exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Steps in this view' }).getByRole('link')).toHaveCount(2);

  await summary.getByRole('button', { name: /switch project/ }).click();
  await expect(summary.getByRole('list', { name: 'Projects' })).toContainText('Browser draft, stored on this device');
  await expect(summary.getByRole('link', { name: /Connect a workflow project/ })).toHaveAttribute('href', '#settings/workflow');
  await page.keyboard.press('Escape');
  await expect(summary.getByRole('list', { name: 'Projects' })).toHaveCount(0);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Storefront', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pin the codebase' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pin a commit' })).toHaveAttribute('href', '#studio/codebase');

  await page.getByRole('link', { name: /^Intelligence map/ }).click();
  await expect(page.getByRole('heading', { name: 'Intelligence map', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Frame the study, Inputs saved' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pin the codebase, Up next' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Live UX, After the proof of concept' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Usability protocol, Waiting on earlier steps' }))
    .toHaveAccessibleDescription('Comes after PMF experiment and Map the journey to code.');
});

test('the project map stacks into a single column on a phone without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/#map');
  await expect(page.getByRole('heading', { name: 'Intelligence map', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#knowledge$/);
  await expect(page.getByRole('link', { name: 'Frame the study, Up next' })).toBeVisible();
  expect(await page.locator('html').evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(360);
});
