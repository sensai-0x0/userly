// Bind gateway tasks to commands already authorised by the Studio or the assistance route.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { suggestionOutput, type Project } from '../src/workflow/contracts.ts';
import { exceptionCode, ResearchException } from '../src/workflow/exceptions.ts';
import { fence, modelDocumentOutput } from '../src/workflow/instructions.ts';
import type { RunRecord } from '../src/workflow/runs.ts';
import { block, WorkflowError } from './errors.ts';
import type { AssistanceProvider } from './assistance.ts';
import { requireProjectScope, toActor } from './auth.ts';
import type { GenerationProvider } from './generation.ts';
import type { LlmConfiguration } from './llm-config.ts';
import { snapshotContext } from './llm-domain.ts';
import { createMockModelAdapter } from './llm-adapters.ts';
import type { SqliteInvocationStore } from './llm-sqlite-store.ts';
import type { RunStreams } from './llm-stream.ts';
import { modelProfileForTask } from './llm-task-registry.ts';
import type { TaskKind } from './llm-domain.ts';
import { ModelGateway } from './model-provider.ts';

type MockConfiguration = Extract<LlmConfiguration, { mode: 'mock' }>;
const jsonSchema = z.record(z.string(), z.json());
const guidanceSchema = jsonSchema.parse(z.toJSONSchema(suggestionOutput));
const guidance = {
  suggestions: ['Review the existing prerequisites before choosing the next action.'],
  openQuestions: ['Which decision is blocked by missing evidence?'],
  decisionSummary: 'This synthetic fixture checks that guidance stays advisory.',
  considerations: ['Keep assumptions separate from observed evidence.'],
};

function documentSchema(sectionIds: readonly string[]) {
  const section = modelDocumentOutput.shape.sections.element.extend({ id: z.enum(sectionIds) });
  return jsonSchema.parse(z.toJSONSchema(modelDocumentOutput.extend({ sections: section.array().length(sectionIds.length) })));
}

export class StageModel {
  readonly name = 'Local model fixture';
  readonly #gateway: ModelGateway;
  readonly #timeoutMs: number;
  readonly configuration: MockConfiguration;
  readonly store: SqliteInvocationStore;
  readonly #streams?: RunStreams;

  constructor(configuration: MockConfiguration, store: SqliteInvocationStore, gateway?: ModelGateway, streams?: RunStreams) {
    if (configuration.mode !== 'mock' || gateway?.mode === 'anthropic') {
      throw new Error('Workflow content requires the local fixture model.');
    }
    this.configuration = configuration;
    this.store = store;
    this.#streams = streams;
    const profiles = Object.values(configuration.profiles);
    this.#timeoutMs = Math.max(...profiles.map(({ timeoutMs }) => timeoutMs));
    this.#gateway = gateway ?? new ModelGateway(configuration, store, createMockModelAdapter((request) => {
      // The server supplies a closed set of section IDs. Fixture output never derives from input text.
      const schema = request.output.kind === 'json' ? request.output.schema : {};
      const sections = schema.properties as { sections?: { items: { properties: { id: { enum?: string[]; const?: string } } } } };
      const idSchema = sections?.sections?.items.properties.id;
      const ids = idSchema?.enum ?? (idSchema?.const ? [idSchema.const] : []);
      const output = request.task.owner.kind === 'assistance' ? guidance : {
        sections: ids.map((id) => ({ id, body: 'Synthetic draft for ' + id.replaceAll('_', ' ') + '.' })),
        assumptions: [], unknowns: [],
      };
      const text = JSON.stringify(output);
      return { text, deltas: [text], usage: { status: 'reported', inputTokens: 4, outputTokens: 4, billedUsdMicros: 0 } };
    }));
  }

  scope(projectId: string) {
    return { tenantId: this.configuration.tenantId, projectId };
  }

  forRun(project: Project, run: RunRecord) {
    if (project.mode !== 'fixture' || run.projectId !== project.id) {
      block('DATA_POLICY_DENIED', 'Model generation requires a run for this fixture project.');
    }
    const scope = this.scope(project.id);
    let instructions: ReturnType<SqliteInvocationStore['listRunInstructions']> = [];
    let taskId: string | undefined;
    const provider: GenerationProvider = {
      name: this.name, source: 'model', ownsRetries: true,
      generate: async (request, signal) => {
        const { kind, prompt, outputSchema, inputRevisions } = request.task;
        const snapshot = snapshotContext({ scope, projectRevision: project.revision, inputRevisions, evidence: [] });
        const schema = documentSchema(request.sectionIds);
        const input = {
          task: {
            ...this.#identity(kind), scope, actor: { id: run.actor, role: 'author' as const, kind: run.actorKind },
            owner: { kind: 'stage_run' as const, id: run.runId, stage: run.stage },
            kind, contextDigest: snapshot.digest, prompt, outputSchema,
          },
          snapshot, dataClass: 'synthetic' as const, system: request.system, input: request.user,
          output: { kind: 'json' as const, schema },
          maxOutputTokens: request.maxOutputTokens,
        };
        const sequences = instructions.slice(0, request.includedCorrections).map(({ sequence }) => sequence);
        try {
          const profile = this.configuration.profiles[modelProfileForTask(kind)];
          const streams = profile.capabilities.includes('streaming') ? this.#streams : undefined;
          const onDelta = streams && ((text: string) => streams.delta(scope, run.runId, input.task.taskId, text));
          const result = await this.#gateway.invoke(input, signal, onDelta, sequences);
          if (result.status === 'succeeded') {
            taskId = result.taskId;
            return result.output;
          }
          const typed = exceptionCode.safeParse(result.code);
          throw new ResearchException(typed.success ? typed.data : 'MODEL_UNAVAILABLE');
        } catch (error) {
          if (!(error instanceof WorkflowError)) throw error;
          const typed = exceptionCode.safeParse(error.code);
          const code = error.code === 'CONCURRENCY_LIMIT' ? 'RATE_LIMITED' : error.status === 403 ? 'AUTHORIZATION_DENIED' : 'MODEL_UNAVAILABLE';
          throw new ResearchException(typed.success ? typed.data : code);
        }
      },
    };
    return {
      provider,
      limits: (kind: TaskKind, sectionIds: readonly string[]) => {
        const profile = this.configuration.profiles[modelProfileForTask(kind)];
        return { maxPromptBytes: profile.maxInputTokens - Buffer.byteLength(JSON.stringify(documentSchema(sectionIds))) - 256,
          maxOutputTokens: profile.maxOutputTokens };
      },
      corrections: () => {
        this.store.redactExpiredInstructions(new Date().toISOString());
        instructions = this.store.listRunInstructions(scope, run.runId);
        return instructions.map(({ text }) => text);
      },
      taskId: () => taskId,
    };
  }

  assistance(): AssistanceProvider {
    return {
      name: this.name, source: 'model',
      suggest: async (context, signal, invocation) => {
        if (!invocation?.principal || invocation.project.mode !== 'fixture') block('DATA_POLICY_DENIED', 'Only scoped fixture guidance is enabled.');
        const { principal, project, id } = invocation;
        requireProjectScope(principal, project.id);
        const scope = this.scope(project.id);
        const snapshot = snapshotContext({ scope, projectRevision: project.revision, inputRevisions: {}, evidence: [] });
        const result = await this.#gateway.invoke({
          task: {
            ...this.#identity('suggest_actions'), scope, actor: toActor(principal), owner: { kind: 'assistance', id },
            kind: 'suggest_actions', contextDigest: snapshot.digest, prompt: { id: 'fixture_guidance', revision: 1 },
            outputSchema: { id: 'phase_suggestions', revision: 1 },
          },
          snapshot, dataClass: 'synthetic',
          system: 'Offer advisory documentation guidance from the supplied workflow metadata. Do not infer observed evidence, approve work or initiate actions. Return JSON.',
          input: fence('workflow_metadata', context),
          output: { kind: 'json', schema: guidanceSchema },
          maxOutputTokens: Math.min(800, this.configuration.profiles.balanced.maxOutputTokens),
        }, signal);
        if (result.status === 'failed') throw new ResearchException('MODEL_UNAVAILABLE');
        return result.output;
      },
    };
  }

  #identity(idempotencyKey: string) {
    const now = Date.now();
    return {
      idempotencyKey, taskId: randomUUID(), createdAt: new Date(now).toISOString(),
      deadline: new Date(now + this.#timeoutMs).toISOString(),
    };
  }
}
