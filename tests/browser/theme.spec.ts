import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the system theme is used on first visit and follows the device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#home');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the topbar toggle sets an explicit theme that survives reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/#home');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Settings chooses system, light or dark explicitly', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#settings');
  const theme = page.getByRole('group', { name: 'Theme' });
  await expect(theme.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await theme.getByRole('button', { name: 'Light' }).click();
  await expect(theme.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await theme.getByRole('button', { name: 'System' }).click();
  await expect(theme.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

const areaPages = ['home', 'settings', 'studio', 'knowledge', 'impact', 'library', 'settings/models'] as const;

test('every area passes axe in both themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    // Reduced motion: axe must measure settled colours, not a view mid-entrance.
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const area of areaPages) {
      await page.goto('/#' + area);
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      await expect(page.locator('#workspace-content')).toBeVisible();
      const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
      const violations = results.violations.map(({ id, nodes }) =>
        id + ': ' + nodes.map((node) => node.target.join(' ') + ' (' + (node.any[0]?.message ?? '') + ')').join(', '));
      expect(violations, area + ' in ' + colorScheme).toEqual([]);
    }
  }
});
