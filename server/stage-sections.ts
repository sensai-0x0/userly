// Section production for a run: deterministic templates first, optional model synthesis for
// `model` sections, with bounded transient retries and one targeted repair (base.md §9, §13).
import type { BehaviourProfile } from '../src/workflow/behaviour.ts';
import type { ContextItem } from '../src/workflow/context.ts';
import { pendingMarker, renderSection, type StageTemplate } from '../src/workflow/document-render.ts';
import type { DocumentRevision, DocumentSection } from '../src/workflow/documents.ts';
import { backoffMs, exceptionCatalogue, mayRetry, ResearchException } from '../src/workflow/exceptions.ts';
import { composeInstructions, modelDocumentOutput, type ModelDocumentOutput, type Operation } from '../src/workflow/instructions.ts';
import { classifyFailure, type GenerationProvider } from './generation.ts';
import { studioTaskFor, studioTaskKind } from './llm-task-registry.ts';
import type { TaskKind } from './llm-domain.ts';

export interface SectionPlan {
  readonly projectId: string;
  readonly definition: StageTemplate;
  readonly profile: BehaviourProfile;
  readonly targets: readonly string[];
  readonly existing: DocumentRevision | null;
  readonly context: ReadonlyMap<string, ContextItem>;
  readonly upstream: ReadonlyMap<string, DocumentRevision>;
  readonly operation: Operation;
}

export interface SectionOutcome {
  readonly sections: DocumentSection[];
  readonly unknowns: string[];
  readonly assumptions: string[];
  readonly modelCalls: number;
  readonly repaired: boolean;
  readonly source: 'deterministic' | 'model';
}

export interface ModelRuntime {
  readonly provider: GenerationProvider | null;
  readonly sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly random: () => number;
  readonly onRetry: (attempt: number) => void;
  readonly corrections?: () => readonly string[];
  readonly limits?: (kind: TaskKind, sectionIds: readonly string[]) => { maxPromptBytes: number; maxOutputTokens: number };
}

function render(plan: SectionPlan) {
  const inputs = { context: plan.context, documents: plan.upstream };
  return plan.definition.sections.map((definition) => ({ definition, ...renderSection(definition, inputs) }));
}

async function callWithRetry(runtime: ModelRuntime, plan: SectionPlan, request: Parameters<GenerationProvider['generate']>[0], signal: AbortSignal) {
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      return await runtime.provider!.generate(request, signal);
    } catch (error) {
      const code = classifyFailure(error, signal);
      const budget = Math.min(plan.profile.recoveryPolicy.maxTransientRetries + 1, 3);
      const transient = exceptionCatalogue[code].kind === 'transient';
      if (runtime.provider?.ownsRetries || !transient || !mayRetry(code, attempt) || attempt >= budget) {
        throw error instanceof ResearchException ? error : new ResearchException(code);
      }
      runtime.onRetry(attempt);
      await runtime.sleep(backoffMs(attempt, runtime.random), signal);
    }
  }
}

function checkOutput(raw: unknown, ids: readonly string[]): { output?: ModelDocumentOutput; findings: string[] } {
  const parsed = modelDocumentOutput.safeParse(raw);
  if (!parsed.success) return { findings: ['The reply did not match the output contract.'] };
  const returned = new Set(parsed.data.sections.map(({ id }) => id));
  const findings = [
    ...ids.filter((id) => !returned.has(id)).map((id) => 'Section ' + id + ' is missing.'),
    ...[...returned].filter((id) => !ids.includes(id)).map((id) => 'Section ' + id + ' was not requested.'),
    ...parsed.data.sections.filter(({ body }) => body.includes(pendingMarker)).map(({ id }) => 'Section ' + id + ' contains pending text.'),
  ];
  if (returned.size !== parsed.data.sections.length) findings.push('A section was repeated.');
  return findings.length ? { findings } : { output: parsed.data, findings };
}

async function synthesise(runtime: ModelRuntime, plan: SectionPlan, ids: string[], signal: AbortSignal) {
  const budget = plan.profile.modelCallBudget.maxCallsPerRun;
  let calls = 0;
  let findings: string[] = [];
  for (let repair = 0; repair <= plan.profile.recoveryPolicy.maxRepairAttempts; repair += 1) {
    if (calls >= budget) break;
    const operation = repair ? 'repair' : plan.operation;
    const limits = runtime.limits?.(studioTaskKind(operation), ids);
    const profile = limits ? { ...plan.profile, modelCallBudget: { ...plan.profile.modelCallBudget,
      maxContextChars: Math.min(plan.profile.modelCallBudget.maxContextChars, limits.maxPromptBytes),
    } } : plan.profile;
    const instructions = composeInstructions({
      projectId: plan.projectId, profile, document: plan.definition, operation, sectionIds: ids,
      context: [...plan.context.values()], upstream: [...plan.upstream.values()], existing: plan.existing,
      corrections: runtime.corrections?.() ?? [], findings,
    });
    calls += 1;
    let raw: unknown;
    try {
      raw = await callWithRetry(runtime, plan, {
        system: instructions.system, user: instructions.user, maxOutputTokens: Math.min(4_000, limits?.maxOutputTokens ?? 4_000),
        task: studioTaskFor(operation, instructions),
        sectionIds: ids, includedCorrections: instructions.includedCorrections,
      }, signal);
    } catch (error) {
      if (!(error instanceof ResearchException) || error.code !== 'INVALID_MODEL_OUTPUT') throw error;
      findings = [error.message];
      continue;
    }
    const checked = checkOutput(raw, ids);
    if (checked.output) return { output: checked.output, calls, repaired: repair > 0, inputRevisions: instructions.inputRevisions };
    findings = checked.findings;
  }
  throw new ResearchException('INVALID_MODEL_OUTPUT', 'The generated draft did not match the document structure after repair.');
}

/** Produce the sections for one run. User-authored sections are never replaced unless targeted. */
export async function produceSections(plan: SectionPlan, runtime: ModelRuntime, signal: AbortSignal): Promise<SectionOutcome> {
  const rendered = render(plan);
  const previous = new Map(plan.existing?.sections.map((section) => [section.id, section]) ?? []);
  const targets = new Set(plan.targets);
  const modelIds = runtime.provider
    ? rendered.filter(({ definition }) => definition.source === 'model' && targets.has(definition.id)).map(({ definition }) => definition.id) : [];
  const synthesis = modelIds.length ? await synthesise(runtime, plan, modelIds, signal) : null;
  const generated = new Map(synthesis?.output.sections.map((section) => [section.id, section.body]) ?? []);
  const sections = rendered.map(({ definition, section }) => {
    const kept = previous.get(definition.id);
    if (!targets.has(definition.id) && kept) return kept;
    const body = generated.get(definition.id);
    if (!body || !synthesis) return section;
    const missing = Object.fromEntries(Object.entries(section.inputRevisions).filter(([, revision]) => revision === 0));
    return { ...section, body, origin: 'model' as const, inputRevisions: { ...missing, ...synthesis.inputRevisions } };
  });
  const unknowns = rendered.filter(({ definition }) => targets.has(definition.id)).flatMap(({ unknowns }) => unknowns);
  const refining = plan.operation === 'regenerate_section';
  const previousUnknowns = refining ? plan.existing?.unknowns ?? [] : [];
  const previousAssumptions = refining || !synthesis ? plan.existing?.assumptions ?? [] : [];
  return {
    sections, modelCalls: synthesis?.calls ?? 0, repaired: synthesis?.repaired ?? false,
    unknowns: [...new Set([...previousUnknowns, ...unknowns, ...(synthesis?.output.unknowns ?? [])])].slice(0, 40),
    assumptions: [...new Set([...previousAssumptions, ...(synthesis?.output.assumptions ?? [])])].slice(0, 40),
    source: synthesis ? 'model' : 'deterministic',
  };
}
