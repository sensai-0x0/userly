import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const e2eToken = 'studio-e2e-credential-0001'; // the e2e API's test-only author credential

async function startProject(page: Page, id: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Start a new project' }).click();
  await expect(page).toHaveURL(/#studio\/interview$/);
  await expect(page.getByRole('heading', { name: 'Start a new project' })).toBeVisible();
  await expect(page.getByLabel('Create a synthetic fixture')).toBeChecked();
  await page.getByLabel('Study ID').fill(id);
  await page.getByLabel('Bearer credential').fill(e2eToken);
  await page.getByLabel('Fixture name').fill('Research Hub');
  await page.getByRole('button', { name: 'Create & connect' }).click();
}

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).include('#workspace-content').analyze();
  return results.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => id + ': ' + nodes.map((node) => node.target.join(' ')).join(', '));
}

test('interview: a new project is talked through, fills the brief, and a later phase updates an earlier one', async ({ page }) => {
  await startProject(page, 'interview-e2e');
  const log = page.getByRole('log', { name: 'Ideation conversation' });
  const canvas = page.getByRole('region', { name: 'Product vision and intent' });
  await expect(log).toContainText('What problem does it solve, and for whom?');
  await expect(canvas).toContainText('Research Hub', { timeout: 10_000 });

  // A few words.
  const answer = page.getByLabel('Your answer');
  await answer.fill('Teams lose research context between studies');
  await answer.press('Enter');
  await expect(log.getByText('Noted: Problem', { exact: true })).toBeVisible();
  await expect(canvas).toContainText('Teams lose research context between studies');
  await expect(answer).toBeFocused();

  // Nothing at all: a suggestion, recorded as an assumption.
  await page.getByRole('button', { name: 'Suggest for me' }).click();
  await expect(log).toContainText('Asked for a suggestion');
  await expect(canvas.locator('.canvas-key[data-status="assumed"]')).toHaveCount(1);
  await expect(canvas).toContainText('Assumed');

  // A lot at once.
  await answer.fill('Objectives: Ten validated interviews this quarter\nMarket: Small SaaS teams');
  await page.getByRole('button', { name: 'Send answer' }).click();
  await expect(log).toContainText('I picked up 2 things');
  await expect(canvas).toContainText('Small SaaS teams');

  // A later phase changes what Ideation settled: it proposes, it does not overwrite.
  const rail = page.getByRole('navigation', { name: 'Interview phases' });
  await rail.getByRole('link', { name: /^PMF/ }).click();
  const pmfLog = page.getByRole('log', { name: 'PMF conversation' });
  await expect(pmfLog).toContainText('carrying forward');
  await answer.fill('Market: Design agencies');
  await answer.press('Enter');
  await expect(pmfLog.getByText('Flagged for Ideation: Market', { exact: true })).toBeVisible();
  await expect(pmfLog).toContainText('I’ll flag market for Ideation to review');
  await expect(page.getByRole('region', { name: 'Product-market fit validation plan' })).toContainText('update pending');
  const ideation = rail.getByRole('link', { name: /^Ideation/ });
  await expect(ideation).toHaveAttribute('data-indicator', 'glow-first');
  await expect(ideation).toContainText('updated');
  await expect(ideation).toContainText('1 update to review');

  // Opening Ideation shows the update once with its arrow; afterwards it only glows until resolved.
  await ideation.click();
  const update = page.getByRole('list', { name: 'Updates from later phases' }).getByRole('listitem');
  await expect(update).toContainText('↖ updated');
  await expect(update).toContainText('Design agencies');
  await expect(ideation).toHaveAttribute('data-indicator', 'glow');
  await expect(ideation.locator('.rail-updated')).toHaveCount(0);
  expect(await seriousViolations(page)).toEqual([]);

  await update.getByRole('button', { name: 'Accept update' }).click();
  await expect(page.getByRole('list', { name: 'Updates from later phases' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Product vision and intent' })).toContainText('Design agencies');
  await expect(ideation).toHaveAttribute('data-indicator', 'resolved');
  await expect(ideation).toContainText('updates reviewed');
});

test('interview: works at phone width without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startProject(page, 'interview-phone');
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('What problem does it solve');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('Skipped this one');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await seriousViolations(page)).toEqual([]);
});

test('interview: the conversation and canvas keep their contrast in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await startProject(page, 'interview-dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('region', { name: 'Product vision and intent' })).toContainText('Research Hub', { timeout: 10_000 });
  const answer = page.getByLabel('Your answer');
  await answer.fill('Teams lose research context between studies');
  await answer.press('Enter');
  await expect(page.getByRole('log', { name: 'Ideation conversation' }).getByText('Noted: Problem', { exact: true })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

// A deterministic stand-in for the browser's speech engine: interim words, then a final phrase.
const fakeSpeech = () => {
  class FakeRecognition {
    lang = ''; continuous = false; interimResults = false;
    onstart: (() => void) | null = null; onend: (() => void) | null = null;
    onresult: ((event: unknown) => void) | null = null; onerror: ((event: unknown) => void) | null = null;
    start() {
      setTimeout(() => this.onstart?.(), 10);
      setTimeout(() => this.onresult?.({ results: [{ isFinal: false, 0: { transcript: 'teams lose' } }] }), 60);
      setTimeout(() => this.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Teams lose research context' } }] }), 120);
    }
    stop() { setTimeout(() => this.onend?.(), 10); }
    abort() { this.onend?.(); }
  }
  Object.defineProperty(window, 'SpeechRecognition', { value: FakeRecognition, configurable: true });
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: FakeRecognition, configurable: true });
};

test('interview: talk instead of typing, review the words, then send them as a spoken answer', async ({ page }) => {
  await page.addInitScript(fakeSpeech);
  await startProject(page, 'interview-voice');
  const log = page.getByRole('log', { name: 'Ideation conversation' });
  await expect(log).toContainText('What problem does it solve');
  const answer = page.getByLabel('Your answer');
  await page.getByRole('button', { name: 'Talk instead of typing' }).click();
  await expect(page.getByText('Listening… speak naturally')).toBeVisible();
  await expect(answer).toHaveValue('Teams lose research context');
  await page.getByRole('button', { name: 'Stop speaking and review' }).click();
  await expect(page.getByRole('button', { name: 'Talk instead of typing' })).toHaveAttribute('aria-pressed', 'false');
  await answer.press('Enter');
  await expect(log.getByText('Spoken', { exact: true })).toBeVisible();
  await expect(log.getByText('Noted: Problem', { exact: true })).toBeVisible();
  await expect(answer).toHaveValue('');
});

test('interview: sending while still listening never brings the spoken words back afterwards', async ({ page }) => {
  await page.addInitScript(fakeSpeech);
  await startProject(page, 'interview-voice-late');
  const log = page.getByRole('log', { name: 'Ideation conversation' });
  await expect(log).toContainText('What problem does it solve');
  const answer = page.getByLabel('Your answer');
  await page.getByRole('button', { name: 'Talk instead of typing' }).click();
  await expect(answer).toHaveValue('teams lose');
  await answer.press('Enter');
  await expect(log.getByText('Noted: Problem', { exact: true })).toBeVisible();
  await page.waitForTimeout(400); // the fake engine still fires its final result after the send
  await expect(answer).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Talk instead of typing' })).toHaveAttribute('aria-pressed', 'false');
});

test('interview: without any voice path the microphone is not offered', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
  });
  await startProject(page, 'interview-novoice');
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('What problem does it solve');
  await expect(page.getByRole('button', { name: 'Talk instead of typing' })).toHaveCount(0);
  await expect(page.getByText('Type or speak.')).toHaveCount(0);
});

test('interview: with reduced motion the update indicator is a still ring with its words intact', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startProject(page, 'interview-calm');
  const answer = page.getByLabel('Your answer');
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('What problem does it solve');
  await answer.fill('Market: Small SaaS teams');
  await answer.press('Enter');
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('noted under market');
  await page.getByRole('navigation', { name: 'Interview phases' }).getByRole('link', { name: /^PMF/ }).click();
  await expect(page.getByRole('log', { name: 'PMF conversation' })).toContainText('carrying forward');
  await answer.fill('Market: Design agencies');
  await answer.press('Enter');
  const ideation = page.getByRole('navigation', { name: 'Interview phases' }).getByRole('link', { name: /^Ideation/ });
  await expect(ideation).toHaveAttribute('data-indicator', 'glow-first');
  await expect(ideation).toContainText('updated');
  const style = await ideation.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { duration: parseFloat(computed.animationDuration), shadow: computed.boxShadow };
  });
  expect(style.duration).toBeLessThan(0.01);
  expect(style.shadow).not.toBe('none');
});

test('interview: the last step shows what each tool would capture, as drafts, with nothing connected', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await startProject(page, 'interview-connect');
  await expect(page.getByRole('log', { name: 'Ideation conversation' })).toContainText('What problem does it solve');
  await page.getByRole('navigation', { name: 'Interview phases' }).getByRole('link', { name: /^Connect tools/ }).click();
  await expect(page).toHaveURL(/#studio\/interview\/connect$/);
  const tools = page.getByRole('region', { name: 'Connect your tools' });
  await expect(tools.getByRole('heading', { name: 'Ready to draft from your interview' })).toBeVisible();

  const notion = tools.getByRole('listitem', { name: 'Notion' });
  await notion.getByText('Preview draft: One page per phase brief').click();
  await expect(notion).toContainText('Ideation brief: 1 of 11 settled');
  await expect(notion).toContainText('Draft only. Nothing is sent from this build.');

  const typeform = tools.getByRole('listitem', { name: 'Typeform' });
  await expect(typeform).toContainText('consent, pseudonymous IDs, retention and withdrawal');
  await expect(typeform.getByRole('link', { name: /Research questions/ })).toHaveAttribute('href', '#studio/interview/discovery');
  await expect(tools.getByText('Not connected', { exact: true })).toHaveCount(8);
  expect(await seriousViolations(page)).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  // The shell animates into its phone layout after a resize; judge the settled layout.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(external).toEqual([]);
});
