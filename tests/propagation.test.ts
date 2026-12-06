import assert from 'node:assert/strict';
import test from 'node:test';
import { corpusDocuments, corpusProblems } from '../src/workflow/corpus.ts';
import {
  ancestorsOf, descendantsOf, planPropagation, predictNextTool, suggestedBacktrack, upstreamOf,
} from '../src/workflow/propagation.ts';
import { parseStyle, renderPlan, renderPlanMarkdown } from '../src/workflow/presentation.ts';

test('the document corpus only cites artifact kinds the workflow produces', () => {
  assert.deepEqual(corpusProblems(), []);
  assert.ok(Object.keys(corpusDocuments).includes('prd'));
  assert.ok(Object.keys(corpusDocuments).includes('architecture'));
});

test('artifact lineage follows needs, tracks and same-phase order', () => {
  assert.deepEqual(upstreamOf('survey_readout'), ['survey_instrument']);
  assert.ok(ancestorsOf('usability_readout').has('build_receipt'));
  assert.ok(ancestorsOf('usability_readout').has('prototype'));
  assert.ok(ancestorsOf('usability_readout').has('snapshot'));
  assert.ok(descendantsOf('research_intent').has('deployment_plan'));
  assert.ok(!descendantsOf('deployment_receipt').has('research_intent'));
});

test('a forward-only change refreshes dependants in dependency order and never touches ancestors', () => {
  const plan = planPropagation({ origin: 'design_brief', backTo: [], summary: 'Add keyboard navigation need' });
  const kinds = plan.steps.map((step) => step.kind);
  assert.equal(plan.steps[0].action, 'revise');
  assert.equal(plan.steps[0].kind, 'design_brief');
  assert.ok(kinds.indexOf('prototype') < kinds.indexOf('development_handoff'));
  assert.ok(kinds.indexOf('build_receipt') < kinds.indexOf('usability_protocol'));
  assert.ok(!kinds.includes('research_intent'));
  assert.ok(!kinds.includes('snapshot'));
  assert.ok(plan.steps.filter((step) => step.action === 'refresh').every((step) => step.direction === 'forward'));
});

test('backpropagation revises chosen ancestors first and widens the refresh set', () => {
  const forward = planPropagation({ origin: 'usability_readout', backTo: [], summary: 'Users cannot find export' });
  const back = planPropagation({ origin: 'usability_readout', backTo: ['design_brief'], summary: 'Users cannot find export' });
  assert.equal(back.steps[0].kind, 'design_brief');
  assert.equal(back.steps[0].direction, 'backward');
  const kinds = back.steps.map((step) => step.kind);
  assert.ok(kinds.indexOf('design_brief') < kinds.indexOf('usability_readout'));
  assert.ok(kinds.includes('prototype'));
  assert.ok(!forward.steps.some((step) => step.kind === 'prototype'));
  assert.ok(back.documents.length >= forward.documents.length);
  assert.ok(back.documents.some((document) => document.id === 'design_spec'));
});

test('rejects backtracking to an artifact that is not upstream', () => {
  assert.throws(() => planPropagation({ origin: 'design_brief', backTo: ['ux_report'], summary: 'x' }), /not upstream/);
  assert.throws(() => planPropagation({ origin: 'design_brief', backTo: [], summary: '' }));
  assert.throws(() => planPropagation({ origin: 'nonsense' as never, backTo: [], summary: 'x' }));
});

test('targeted regeneration estimates fewer tokens than rebuilding the corpus', () => {
  const plan = planPropagation({ origin: 'deployment_receipt', backTo: [], summary: 'Rollback verified' });
  assert.ok(plan.tokens.targeted > 0);
  assert.ok(plan.tokens.targeted < plan.tokens.full);
  assert.ok(plan.tokens.savedPercent > 0 && plan.tokens.savedPercent < 100);
});

test('steps that share a tool are grouped to limit tool switching', () => {
  const plan = planPropagation({ origin: 'research_intent', backTo: [], summary: 'Narrow audience' });
  const switches = plan.steps.slice(1).filter((step, index) => step.tool !== plan.steps[index].tool).length;
  assert.equal(plan.toolSwitches, switches);
  assert.ok(plan.toolSwitches < plan.steps.length - 1);
});

test('next-tool prediction learns from history and falls back to the canonical order', () => {
  const candidates = ['design', 'survey'] as const;
  assert.equal(predictNextTool([], 'intake', candidates), 'survey');
  const history = ['intake', 'design', 'intake', 'design', 'intake', 'survey'] as const;
  assert.equal(predictNextTool(history, 'intake', candidates), 'design');
});

test('suggested backtrack targets are the direct inputs of the changed artifact', () => {
  assert.deepEqual(suggestedBacktrack('pmf_readout').sort(), ['pmf_experiment', 'survey_readout']);
  assert.deepEqual(suggestedBacktrack('research_intent'), []);
});

test('human rendering reads as guidance; agent rendering ends with executable prompts', () => {
  const plan = planPropagation({ origin: 'usability_readout', backTo: ['design_brief'], summary: 'Users cannot find export' });
  const human = renderPlan(plan, 'human');
  const agent = renderPlan(plan, 'agent');
  assert.equal(human.prompts.length, 0);
  assert.ok(human.checklist.length > 0);
  assert.ok(agent.prompts.length === plan.steps.length + plan.documents.length);
  assert.ok(agent.prompts.every((prompt) => prompt.body.includes('Users cannot find export')));
  assert.ok(agent.prompts.every((prompt) => /Do not fabricate/.test(prompt.body)));
  assert.ok(agent.prompts[0].body.includes('revise_artifact'));
  const markdown = renderPlanMarkdown(plan, 'agent');
  assert.ok(markdown.trimEnd().endsWith(agent.prompts.at(-1)!.body + '\n```'));
  assert.ok(renderPlanMarkdown(plan, 'human').includes('## What to do next'));
});

test('style parsing defaults to human for unknown stored values', () => {
  assert.equal(parseStyle('agent'), 'agent');
  assert.equal(parseStyle('robot'), 'human');
  assert.equal(parseStyle(null), 'human');
});
