// End-of-interview tool picker: a pure capture map. For each tool, what connecting would read in,
// what it could write out (always a previewed draft that needs approval), and what that needs
// from the interview. Nothing here performs I/O, and this build connects nothing, so every plan
// says `not-connected` and every draft says `draft` (AGENTS.md: external writes need approval).
import { labelOf } from '../workflow/context-keys.ts';
import type { InterviewView } from '../workflow/interview.ts';
import { stageDefinitions } from '../workflow/lifecycle.ts';

export type ToolCategory = 'Engineering' | 'Documentation' | 'Design' | 'Research' | 'Team';

export interface ToolDraft {
  readonly title: string;
  readonly preview: string;
  readonly status: 'draft';
}

type Values = (key: string) => string | null;

export interface Tool {
  readonly id: string;
  readonly name: string;
  readonly category: ToolCategory;
  readonly summary: string;
  /** What connecting would bring into the project. */
  readonly reads: readonly string[];
  /** What it could write out, each only as a draft you approve. */
  readonly writes: readonly string[];
  /** Context keys a useful draft needs. */
  readonly needs: readonly string[];
  /** Touches participant data, so consent, pseudonymous IDs and retention apply before any use. */
  readonly participantData: boolean;
  drafts(values: Values, view: InterviewView): ToolDraft[];
}

const lines = (value: string | null) => (value ?? '').split(/\r?\n|;\s*/).map((line) => line.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean);
const bullet = (items: readonly string[]) => items.map((item) => '- ' + item).join('\n');
const or = (value: string | null, fallback: string) => value ?? fallback;
const draft = (title: string, preview: string): ToolDraft => ({ title, preview, status: 'draft' });

export const toolCatalogue: readonly Tool[] = [
  {
    id: 'github', name: 'GitHub', category: 'Engineering', participantData: false,
    summary: 'Pin the code the research is about, and turn the proof-of-concept scope into an issue.',
    reads: ['Repository and pinned commit for the codebase snapshot', 'Open issues that mention the primary journey'],
    writes: ['An issue for the proof-of-concept scope'],
    needs: ['poc_features', 'journey'],
    drafts: (values) => [draft('Issue: proof-of-concept scope', 'Title: ' + or(values('product_name'), 'Proof of concept') + ': ' + or(values('journey'), 'primary journey') +
      '\n\nFeatures to demonstrate:\n' + bullet(lines(values('poc_features'))) + '\n\nLabels: research, proof-of-concept')],
  },
  {
    id: 'linear', name: 'Linear', category: 'Engineering', participantData: false,
    summary: 'Track the proof of concept as a project, one issue per feature, linked back to its research.',
    reads: ['Existing projects and issues for the product', 'Cycle dates, to fit research around delivery'],
    writes: ['A project with one issue per proof-of-concept feature'],
    needs: ['poc_features', 'journey'],
    drafts: (values) => [draft('Project and issues', 'Project: ' + or(values('product_name'), 'Untitled product') + ', proof of concept\nJourney: ' +
      or(values('journey'), 'not settled yet') + '\n\nIssues:\n' + bullet(lines(values('poc_features'))))],
  },
  {
    id: 'notion', name: 'Notion', category: 'Documentation', participantData: false,
    summary: 'Publish each phase brief as a page your team can read and comment on.',
    reads: ['Existing product docs to carry into Ideation and Discovery'],
    writes: ['A page for each phase brief'],
    needs: [],
    drafts: (_values, view) => [draft('One page per phase brief', bullet(view.stages.map(({ stage, keys }) =>
      stageDefinitions[stage].label + ' brief: ' + keys.filter(({ status }) => status !== 'missing').length + ' of ' + keys.length + ' settled')))],
  },
  {
    id: 'figma', name: 'Figma', category: 'Design', participantData: false,
    summary: 'Bring in the prototype frames for the journey you will test.',
    reads: ['Prototype frames and flows for the primary journey'],
    writes: ['A comment on the prototype with the tasks to test'],
    needs: ['journey'],
    drafts: (values) => [draft('Comment on the prototype', 'Usability tasks will follow this journey: ' + or(values('journey'), 'not settled yet') +
      '.\nAccessibility target: ' + or(values('accessibility_needs'), 'not settled yet') + '.')],
  },
  {
    id: 'typeform', name: 'Typeform', category: 'Research', participantData: true,
    summary: 'Draft a discovery survey from your research questions.',
    reads: ['Survey responses, only after consent and with pseudonymous IDs'],
    writes: ['A survey draft from your research questions'],
    needs: ['research_questions'],
    drafts: (values) => [draft('Discovery survey', 'Audience: ' + or(values('audience'), 'not settled yet') + '\n\nQuestions:\n' +
      bullet(lines(values('research_questions'))) + '\n\nOpening: a consent statement and how long responses are kept.')],
  },
  {
    id: 'maze', name: 'Maze', category: 'Research', participantData: true,
    summary: 'Set up unmoderated usability tasks for the primary journey.',
    reads: ['Task completion and misclicks, only after consent'],
    writes: ['A usability test for the primary journey'],
    needs: ['journey', 'accessibility_needs'],
    drafts: (values) => [draft('Usability test', 'Mission: complete “' + or(values('journey'), 'the primary journey') + '” without help.\nAccessibility: ' +
      or(values('accessibility_needs'), 'not settled yet') + '\nParticipants: ' + or(values('audience'), 'not settled yet'))],
  },
  {
    id: 'dovetail', name: 'Dovetail', category: 'Research', participantData: true,
    summary: 'Bring tagged insights in as evidence candidates, never as findings on their own.',
    reads: ['Tagged highlights and insights, only after consent; they enter as evidence to review'],
    writes: ['A project with one tag per research question'],
    needs: ['research_questions'],
    drafts: (values) => [draft('Project and tags', 'Project: ' + or(values('product_name'), 'Untitled product') + '\nTags, one per research question:\n' +
      bullet(lines(values('research_questions'))))],
  },
  {
    id: 'slack', name: 'Slack', category: 'Team', participantData: false,
    summary: 'Tell the team when a later phase proposes a change to an earlier one.',
    reads: ['Channel names, to choose where updates go'],
    writes: ['Messages when a phase is updated or completed'],
    needs: ['feedback_channels'],
    drafts: (values, view) => [draft('Update notifications', 'Post to: ' + or(values('feedback_channels'), 'a channel you choose') + '\nWhen: a phase is updated by a later one (' +
      view.proposals.filter(({ status }) => status === 'pending').length + ' waiting now) and when a phase brief is complete.')],
  },
];

export interface IntegrationPlan {
  readonly tool: Tool;
  readonly drafts: readonly ToolDraft[];
  /** Labels of the interview answers a useful draft still needs. */
  readonly missing: readonly string[];
  readonly ready: boolean;
  readonly connection: 'not-connected';
}

/** Every tool with its drafts from the current interview, ready ones first (stable otherwise). */
export function integrationPlans(view: InterviewView): IntegrationPlan[] {
  const values = new Map<string, string>();
  for (const { keys } of view.stages) for (const { key, value } of keys) if (value !== null) values.set(key, value);
  const read: Values = (key) => values.get(key) ?? null;
  const plans = toolCatalogue.map((tool) => {
    const missing = tool.needs.filter((key) => !values.has(key)).map(labelOf);
    return { tool, drafts: tool.drafts(read, view), missing, ready: missing.length === 0, connection: 'not-connected' as const };
  });
  return [...plans.filter(({ ready }) => ready), ...plans.filter(({ ready }) => !ready)];
}
