import { expect, test } from '@playwright/test';

test('switches workflows with a keyboard and keeps view focus and browser history', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('main')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to workspace' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: 'Search' });
  const input = search.getByRole('searchbox', { name: 'Search Userly' });
  await expect(input).toBeFocused();
  await input.fill('evidence checks');
  await page.keyboard.press('Tab');
  await expect(search.getByRole('link', { name: 'Evidence checks' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Evidence checks', exact: true })).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page).toHaveURL(/#knowledge\/checks$/);

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Make better product decisions.' })).toBeVisible();
  const help = page.getByRole('button', { name: 'About browser drafts' });
  await help.focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
  await expect(help).toBeFocused();
});

test('mobile navigation is dismissible and a saved intake announces a persistent toast', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const nav = page.getByRole('navigation', { name: 'Workspace', exact: true });
  await nav.getByRole('link', { name: 'Studio' }).click();
  await expect(nav).toBeHidden();
  await page.getByRole('navigation', { name: 'Studio views' }).getByRole('link', { name: 'Research intake' }).click();
  await page.getByLabel('Decision to inform').fill('Choose a checkout flow');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  await expect(page.getByText('Intake saved.', { exact: true }).filter({ visible: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
  expect(await page.locator('html').evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(360);
});
