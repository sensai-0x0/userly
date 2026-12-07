// Tappable answer suggestions for the scripted interviewer. They are generic starting points, so
// choosing "Suggest for me" records the first one as an explicit assumption, never as a fact.
// Keys that only the team can answer (product name, vision, problem) deliberately have none.
import type { ContextKeyName } from '../src/workflow/context-keys.ts';

export const suggestionCatalogue: Partial<Record<ContextKeyName, readonly string[]>> = {
  audience: ['Early adopters who feel the problem weekly', 'Small product teams (2–10 people)', 'Operations leads at mid-size companies'],
  market: ['One niche we can reach directly first', 'Small SaaS teams', 'Mid-market companies in one region'],
  value_proposition: ['Saves hours of manual work each week', 'Replaces a patchwork of tools with one', 'Makes a risky decision safer'],
  alternatives: ['Spreadsheets and manual workarounds', 'A general-purpose tool they already pay for', 'Doing nothing and living with the problem'],
  constraints: ['Small team, about three months', 'No budget for paid research tools', 'Must meet WCAG 2.2 AA'],
  objectives: ['Validate the problem with ten target users', 'Ship a usable prototype for one journey', 'Reach a clear go or no-go decision'],
  assumptions: ['People feel this problem often enough to change tools', 'The buyer and the user are the same person', 'They would try a new tool without a referral'],
  success_criteria: ['Users finish the core journey unaided', 'Five of ten interviewees ask to try it', 'Weekly active use after the first month'],
  journey: ['First-time setup to first useful result', 'The weekly task the product replaces', 'Inviting a teammate and sharing work'],
  current_state: ['Only an idea and some notes', 'A clickable prototype', 'A live product with early users'],
  research_questions: ['How do people solve this today?', 'What makes the current way painful?', 'What would make them switch?'],
  research_decision: ['Whether to build the first version', 'Which audience to focus on first', 'Which journey to prototype'],
  research_type: ['Exploratory interviews', 'Usability testing of a prototype', 'A short survey to size demand'],
  privacy_posture: ['No personal data beyond first names', 'Pseudonymous IDs and 90-day retention', 'Recordings only with explicit consent'],
  poc_features: ['The one feature that tests the riskiest assumption', 'Import, core task and result', 'A guided first-run journey'],
  accessibility_needs: ['WCAG 2.2 AA', 'Keyboard and screen-reader support', 'Readable at 200% zoom on phones'],
  feedback_channels: ['In-app feedback button', 'A shared email address', 'Monthly customer calls'],
  release_context: ['Private beta with invited users', 'Public launch to one market', 'Internal pilot with one team'],
};

export function suggestionsFor(key: string | null, limit = 3): string[] {
  if (!key) return [];
  return [...(suggestionCatalogue[key as ContextKeyName] ?? [])].slice(0, limit);
}
