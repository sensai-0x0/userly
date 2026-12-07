// Interviewer selection from the environment. Claude runs only when USERLY_INTERVIEW_PROVIDER=claude
// is set explicitly: an Anthropic key present for another purpose never routes interview content
// out (AGENTS.md keeps external assistance opt-in). Otherwise the scripted interviewer runs and says
// so. Unsupported values fail fast at startup rather than silently changing behaviour.
import { createClaudeInterviewer, interviewEfforts, type InterviewEffort } from './interview-claude.ts';
import type { Interviewer } from './interviewer.ts';

export interface InterviewEnvironment {
  readonly ANTHROPIC_API_KEY?: string;
  readonly USERLY_INTERVIEW_PROVIDER?: string;
  readonly USERLY_INTERVIEW_MODEL?: string;
  readonly USERLY_INTERVIEW_EFFORT?: string;
}

export const defaultInterviewModel = 'claude-sonnet-5-5';
const defaultEffort: InterviewEffort = 'medium';

function effortOf(value: string | undefined): InterviewEffort {
  const effort = value?.trim() || defaultEffort;
  if (!(interviewEfforts as readonly string[]).includes(effort)) {
    throw new Error('USERLY_INTERVIEW_EFFORT must be one of ' + interviewEfforts.join(', ') + '.');
  }
  return effort as InterviewEffort;
}

export function interviewerFromEnvironment(environment: InterviewEnvironment): Interviewer | null {
  const apiKey = environment.ANTHROPIC_API_KEY?.trim() || undefined;
  const name = environment.USERLY_INTERVIEW_PROVIDER?.trim() || 'none';
  if (name === 'none') return null;
  if (name !== 'claude') throw new Error('USERLY_INTERVIEW_PROVIDER "' + name + '" is not available in this build.');
  const model = environment.USERLY_INTERVIEW_MODEL?.trim() || defaultInterviewModel;
  return createClaudeInterviewer({ model, effort: effortOf(environment.USERLY_INTERVIEW_EFFORT), apiKey });
}
