// Keep task-to-profile routing and Studio task identity in one place.
import type { ComposedInstructions, Operation } from '../src/workflow/instructions.ts';
import type { ModelProfile, TaskKind } from './llm-domain.ts';

const taskProfiles = {
  generate_document: 'reasoning',
  regenerate_section: 'balanced',
  repair_document_sections: 'fast',
  suggest_actions: 'balanced',
  synthesize_evidence: 'reasoning',
  evaluate_synthesis: 'reasoning',
  // Conversational and latency-sensitive: the default model, not the reasoning one.
  interview_turn: 'balanced',
} as const satisfies Record<TaskKind, ModelProfile['id']>;

const studioTasks = {
  generate_document: 'generate_document',
  regenerate_section: 'regenerate_section',
  repair: 'repair_document_sections',
} as const satisfies Record<Operation, TaskKind>;

export function modelProfileForTask(kind: TaskKind): ModelProfile['id'] {
  return taskProfiles[kind];
}

export function studioTaskKind(operation: Operation): TaskKind {
  return studioTasks[operation];
}

export function studioTaskFor(operation: Operation, { prompt, outputSchema, inputRevisions, checkpointRevision }: ComposedInstructions) {
  return { kind: studioTaskKind(operation), prompt, outputSchema, inputRevisions, checkpointRevision };
}
