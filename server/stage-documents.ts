// Document, context, approval and activity operations for the stage API. Edits are append-only
// and revision-checked; a losing concurrent edit is preserved as a conflict copy (base.md §13).
import { documentFor, profileFor } from '../src/workflow/behaviour-registry.ts';
import { validateDocument } from '../src/workflow/document-render.ts';
import type { DocumentRevision } from '../src/workflow/documents.ts';
import { lifecycleStage } from '../src/workflow/lifecycle.ts';
import { approvalInput, contextUpdateInput, editSectionInput, resolveConflictInput } from '../src/workflow/stage-http-contracts.ts';
import { requireHumanApprover, type Principal } from './auth.ts';
import { block, hold, notFound, parse, WorkflowError } from './errors.ts';
import { canonical, nextRevision, pendingConflicts, stageContext, type StageSnapshot } from './stage-state.ts';
import { contextWrites, documentHistory, exportMarkdown, type StageService } from './stage-service.ts';
import { invalidationWrites } from './stage-transitions.ts';

function requireAuthor(principal: Principal) {
  if (principal.role !== 'author') block('ROLE_DENIED', 'Documents are edited by an author.');
}

function documentResponse(snapshot: StageSnapshot, stage: DocumentRevision['stage'], document: DocumentRevision) {
  return { title: documentFor(stage).title, document, history: documentHistory(snapshot.documents.get(stage) ?? []) };
}

export async function getDocument(service: StageService, principal: Principal, id: string, stageId: string, revision?: string) {
  const stage = parse(lifecycleStage, stageId);
  const snapshot = await service.snapshot(principal, id);
  const documents = snapshot.documents.get(stage) ?? [];
  const document = revision === undefined ? canonical(documents) : documents.find((item) => String(item.revision) === revision);
  return documentResponse(snapshot, stage, document ?? notFound('DOCUMENT_NOT_FOUND', 'This stage has no such document revision.'));
}

export async function exportDocument(service: StageService, principal: Principal, id: string, stageId: string): Promise<string> {
  const { document } = await getDocument(service, principal, id, stageId);
  return exportMarkdown(document.stage, document);
}

export async function editSection(service: StageService, principal: Principal, id: string, stageId: string, sectionId: string, body: unknown) {
  requireAuthor(principal);
  const stage = parse(lifecycleStage, stageId);
  const input = parse(editSectionInput, body);
  const snapshot = await service.snapshot(principal, id);
  const execution = snapshot.executions.get(stage)!;
  const definition = documentFor(stage);
  const sectionDefinition = definition.sections.find((item) => item.id === sectionId) ?? notFound('SECTION_NOT_FOUND', 'This document has no such section.');
  if (execution.runId) hold('RUN_ACTIVE', 'Editing is paused while a run is in progress.');
  if (execution.state === 'FINISHED') hold('REOPEN_REQUIRED', 'Reopen this stage before editing it.');
  const documents = snapshot.documents.get(stage) ?? [];
  const current = canonical(documents) ?? notFound('DOCUMENT_NOT_FOUND', 'This stage has no document yet.');
  const at = new Date().toISOString();
  const base = documents.find((item) => item.revision === input.expectedDocumentRevision) ?? current;
  const sections = base.sections.map((section) => section.id === sectionId
    ? { ...section, title: sectionDefinition.title, body: input.body, origin: 'user' as const, inputRevisions: {} } : section);
  const draft = { ...base, sections, revision: nextRevision(documents), author: principal.id, runId: null, createdAt: at };
  const validation = validateDocument(definition, draft, profileFor(stage));
  if (input.expectedDocumentRevision !== current.revision) await keepConflictCopy(service, principal, id, stage, draft, validation);
  const { conflictsWith: _ignored, ...rest } = draft;
  const document: DocumentRevision = { ...rest, validation, reason: 'edited' };
  try {
    await service.store.apply(id, { documents: [document], executions: invalidationWrites(snapshot, at, { documents: [document] }) });
  } catch (error) {
    // A concurrent edit won the revision: keep this one as a conflict copy instead of losing it.
    if (error instanceof WorkflowError && error.code === 'REVISION_CONFLICT') await keepConflictCopy(service, principal, id, stage, draft, validation);
    throw error;
  }
  return documentResponse({ ...snapshot, documents: new Map([...snapshot.documents, [stage, [...documents, document]]]) }, stage, document);
}

async function keepConflictCopy(service: StageService, principal: Principal, id: string, stage: DocumentRevision['stage'],
  draft: DocumentRevision, validation: DocumentRevision['validation']): Promise<never> {
  const documents = (await service.snapshot(principal, id)).documents.get(stage) ?? [];
  const current = canonical(documents);
  const copy: DocumentRevision = { ...draft, validation, revision: nextRevision(documents), reason: 'conflict_copy',
    conflictsWith: current?.revision ?? draft.revision };
  await service.store.apply(id, { documents: [copy] });
  throw new WorkflowError(409, 'REVISION_CONFLICT', 'Someone changed this document since you loaded it. Both versions are kept.', [String(copy.revision)]);
}

/** Keep one side of a pending conflict. Only allowed while the stage is open for editing. */
export async function resolveConflict(service: StageService, principal: Principal, id: string, stageId: string, body: unknown) {
  requireAuthor(principal);
  const stage = parse(lifecycleStage, stageId);
  const { keepRevision } = parse(resolveConflictInput, body);
  const snapshot = await service.snapshot(principal, id);
  const execution = snapshot.executions.get(stage)!;
  if (execution.runId) hold('RUN_ACTIVE', 'Wait for the active run to finish or cancel it.');
  if (execution.state === 'FINISHED') hold('REOPEN_REQUIRED', 'Reopen this stage before changing its document.');
  const documents = snapshot.documents.get(stage) ?? [];
  const current = canonical(documents);
  const conflicts = pendingConflicts(documents);
  const eligible = new Set([...conflicts.map(({ revision }) => revision), ...(conflicts.length && current ? [current.revision] : [])]);
  if (!eligible.has(keepRevision)) hold('NO_SUCH_CONFLICT', 'Choose either the current revision or a pending conflict copy.', [...eligible].map(String));
  const kept = documents.find((item) => item.revision === keepRevision)!;
  const { conflictsWith: _ignored, ...rest } = kept;
  const at = new Date().toISOString();
  const document: DocumentRevision = { ...rest, revision: nextRevision(documents), reason: 'edited', author: principal.id, runId: null,
    createdAt: at, validation: validateDocument(documentFor(stage), kept, profileFor(stage)) };
  await service.store.apply(id, { documents: [document], executions: invalidationWrites(snapshot, at, { documents: [document] }) });
  return documentResponse({ ...snapshot, documents: new Map([...snapshot.documents, [stage, [...documents, document]]]) }, stage, document);
}

/** Independent human approval of a finished document. It changes research readiness only. */
export async function approve(service: StageService, principal: Principal, id: string, stageId: string, body: unknown) {
  if (principal.role !== 'reviewer') block('ROLE_DENIED', 'Approval requires an independent reviewer.');
  requireHumanApprover(principal);
  const stage = parse(lifecycleStage, stageId);
  const { documentRevision } = parse(approvalInput, body);
  const snapshot = await service.snapshot(principal, id);
  const execution = snapshot.executions.get(stage)!;
  const document = canonical(snapshot.documents.get(stage) ?? []);
  if (execution.state !== 'FINISHED' || !document || document.revision !== documentRevision ||
    document.validation.status !== 'passed' || execution.documentRevision !== documentRevision) {
    hold('APPROVAL_TARGET_CHANGED', 'Only the current finished document revision can be approved.');
  }
  if (document!.author === principal.id) block('APPROVAL_NOT_INDEPENDENT', 'The author of a revision cannot approve it.');
  await service.store.apply(id, { approval: { projectId: id, stage, revision: documentRevision, actor: principal.id,
    at: new Date().toISOString(), expectedExecutionRevision: execution.revision } });
  return { stage: await service.stage(principal, id, stage), replayed: false };
}

export async function getContext(service: StageService, principal: Principal, id: string) {
  const snapshot = await service.snapshot(principal, id);
  return { items: [...stageContext(snapshot).values()], version: snapshot.context.length };
}

/** Update user facts. Dependent finished stages become STALE with reasons; nothing regenerates. */
export async function updateContext(service: StageService, principal: Principal, id: string, body: unknown) {
  requireAuthor(principal);
  const { items } = parse(contextUpdateInput, body);
  const snapshot = await service.snapshot(principal, id);
  const at = new Date().toISOString();
  const known = stageContext(snapshot);
  const changed = items.filter(({ key, value }) => known.get(key)?.value !== value);
  const context = contextWrites(snapshot, changed, at);
  const executions = invalidationWrites(snapshot, at, { contextVersions: new Map(context.map((item) => [item.key, item.version])) });
  if (context.length) await service.store.apply(id, { context, executions });
  const after = await service.snapshot(principal, id);
  return { items: [...stageContext(after).values()], version: after.context.length };
}

export async function getRun(service: StageService, principal: Principal, id: string, runId: string) {
  await service.project(principal, id);
  const run = (await service.store.getRun(id, runId)) ?? notFound('RUN_NOT_FOUND', 'No run has this ID in the project.');
  return { run, stage: await service.stage(principal, id, run.stage) };
}

export async function activity(service: StageService, principal: Principal, id: string) {
  await service.project(principal, id);
  return { items: await service.store.listRecords(id, 50), runs: await service.store.listRuns(id, 20) };
}
