import { expect, test } from '@playwright/test';

test('change propagation toggles between human guidance and agent prompts', async ({ page }) => {
  await page.goto('/#project/propagate');
  await expect(page.getByRole('heading', { name: 'Change propagation', exact: true })).toBeVisible();
  await expect(page.getByText('Describe the change to see the affected work')).toBeVisible();

  await page.getByLabel('Where the change was found').selectOption('usability_readout');
  await page.getByLabel('What changed').fill('Participants could not find export on mobile');
  await page.getByRole('checkbox', { name: /Design brief/ }).check();

  const plan = page.getByRole('region', { name: /usability results/ });
  await expect(plan.getByRole('heading', { name: 'What to do next' })).toBeVisible();
  await expect(plan.getByText(/Go back to Design brief and prototype/)).toBeVisible();
  await expect(plan.getByText(/Prompts \(/)).toHaveCount(0);

  await page.getByRole('radio', { name: 'Agent' }).check({ force: true });
  const agent = page.getByRole('region', { name: 'propagate:usability_readout' });
  await expect(agent.getByRole('heading', { name: /Prompts \(\d+\)/ })).toBeVisible();
  await expect(agent.getByRole('button', { name: 'Copy all prompts' })).toBeVisible();
  await agent.getByText(/P01 · Revise design_brief/).click();
  await expect(agent.getByText(/COMMAND: revise_artifact/).first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole('radio', { name: 'Agent' })).toBeChecked();
});
