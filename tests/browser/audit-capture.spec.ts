import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/*
 * Redesign audit capture. Skipped in the normal suite. Run with
 *   USERLY_CAPTURE_DIR=docs/design/userly-redesign/evidence/<label> bunx playwright test audit-capture
 * It records a screenshot, axe violations, cold-load time to the first heading, DOM
 * size and the number of controls outside the main region for every legacy destination.
 * Legacy hashes are used on purpose so later phases prove each one still resolves.
 */
const outputDirectory = process.env.USERLY_CAPTURE_DIR;
test.skip(!outputDirectory, 'Set USERLY_CAPTURE_DIR to capture audit evidence.');

const legacyRoutes = [
  'overview', 'project/intake', 'project/repository', 'project/graph', 'project/drafts', 'project/validate',
  'project/propagate', 'map', 'studio', 'runtime', 'G01', 'G05', 'methodology', 'plan', 'evaluations',
] as const;

/** Destinations added by the redesign. Captured when they exist (phase 1 onwards). */
const redesignRoutes = (process.env.USERLY_CAPTURE_NEW ?? '').split(',').filter(Boolean);

const viewports = [{ name: 'desktop', width: 1280, height: 860 }, { name: 'phone', width: 390, height: 844 }] as const;

interface RouteEvidence {
  route: string;
  viewport: string;
  finalHash: string;
  heading: string;
  firstHeadingMs: number;
  domNodes: number;
  chromeControls: number;
  horizontalOverflow: boolean;
  axe: { id: string; impact: string | null | undefined; nodes: number; targets: string[] }[];
}

async function seedProject(page: Page) {
  await page.goto('/#project/intake');
  await page.getByLabel('Product', { exact: true }).fill('Storefront');
  await page.getByLabel('Decision to inform').fill('Decide whether to simplify checkout');
  await page.getByLabel('Web journey').fill('Checkout');
  await page.getByRole('button', { name: 'Save research intake' }).click();
  await page.goto('/#project/repository');
  await page.getByRole('button', { name: 'Load sample snapshot' }).click();
  await page.getByRole('listitem').filter({ hasText: 'app/checkout/page.tsx' })
    .getByRole('button', { name: 'Link to journey' }).click();
  await page.goto('/#project/drafts/survey');
  await page.getByRole('button', { name: 'Save draft' }).click();
}

/** Visible focusable controls outside the main region: a proxy for chrome density. */
function chromeControls(page: Page) {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')]
    .filter((element) => !element.closest('main') && element.tabIndex >= 0 && element.offsetParent !== null).length);
}

async function capture(page: Page, route: string, viewport: string): Promise<RouteEvidence> {
  await page.goto('about:blank');
  const started = Date.now();
  await page.goto('/#' + route);
  const heading = page.locator('main h1').first();
  await expect(heading).toBeVisible();
  const firstHeadingMs = Date.now() - started;
  await page.waitForTimeout(1200);
  const name = route.replaceAll('/', '-') + '-' + viewport;
  await page.screenshot({ path: join(outputDirectory!, 'screens', name + '.png'), fullPage: true });
  const results = await new AxeBuilder({ page }).analyze();
  return {
    route,
    viewport,
    finalHash: await page.evaluate(() => window.location.hash),
    heading: (await heading.textContent())?.trim() ?? '',
    firstHeadingMs,
    domNodes: await page.evaluate(() => document.querySelectorAll('*').length),
    chromeControls: await chromeControls(page),
    horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    axe: results.violations.map(({ id, impact, nodes }) => ({ id, impact, nodes: nodes.length,
      targets: nodes.slice(0, 3).map((node) => node.target.join(' ')) })),
  };
}

test('capture audit evidence for every legacy destination', async ({ page }) => {
  test.setTimeout(240_000);
  mkdirSync(join(outputDirectory!, 'screens'), { recursive: true });
  const evidence: RouteEvidence[] = [];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    evidence.push(await capture(page, 'overview', viewport.name + '-empty'));
    await seedProject(page);
    for (const route of [...legacyRoutes, ...redesignRoutes]) evidence.push(await capture(page, route, viewport.name));
  }
  writeFileSync(join(outputDirectory!, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
});
