import { z } from 'zod';
import { ResearchContextDraft } from 'sensai-uiux/src/schemas/context';
import { fetchGitHubSnapshot, isRepositoryFile, makePin, sampleSnapshot, snapshotId, type Snapshot, type SourcePin } from './repository';

const draftKinds = ['survey', 'pmf', 'usability', 'decision', 'issue', 'live'] as const;
export type DraftKind = (typeof draftKinds)[number];

export const draftTypes = {
  survey: { title: 'Survey guide', gate: 'G02' },
  pmf: { title: 'PMF experiment', gate: 'G03' },
  usability: { title: 'Usability protocol', gate: 'G04' },
  decision: { title: 'Decision memo', gate: 'G04' },
  issue: { title: 'Delivery issue', gate: 'G04' },
  live: { title: 'Live event plan', gate: 'G05' },
} as const;

export type Gate = 'G01' | (typeof draftTypes)[DraftKind]['gate'];
export type Brief = z.infer<typeof ResearchContextDraft>;
const savedDraft = z.strictObject({
  id: z.string(),
  key: z.string(),
  kind: z.enum(draftKinds),
  content: z.string(),
  snapshotId: z.string().nullable(),
  createdAt: z.string(),
});

type Draft = z.infer<typeof savedDraft>;

const savedSnapshot = z.strictObject({
  id: z.string(),
  source: z.enum(['github', 'fixture']),
  repository: z.string(),
  commit: z.string(),
  files: z.array(z.custom<Snapshot['files'][number]>(isRepositoryFile)).max(500),
  truncated: z.boolean(),
  capturedAt: z.string(),
}).refine((snapshot) => {
  const pin = makePin(snapshot.repository, snapshot.commit);
  return pin && pin.repository === snapshot.repository && pin.commit === snapshot.commit &&
    snapshot.id === snapshotId(snapshot.source, pin) &&
    new Set(snapshot.files.map((file) => file.path)).size === snapshot.files.length;
});

const savedWorkspace = z.strictObject({
  schema: z.literal(1),
  revision: z.string(),
  brief: ResearchContextDraft,
  journey: z.string(),
  snapshots: z.array(savedSnapshot),
  activeSnapshotId: z.string().nullable(),
  linkedPath: z.string(),
  drafts: z.array(savedDraft),
});

export type Workspace = z.infer<typeof savedWorkspace>;
const storageKey = 'product-researcher.project.v1';

function emptyWorkspace(): Workspace {
  return { schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [] };
}

export function loadWorkspace(storage: Storage): Workspace {
  try {
    const saved = storage.getItem(storageKey);
    if (saved) {
      const result = savedWorkspace.safeParse(JSON.parse(saved));
      if (result.success) return result.data;
    }
  } catch {
    // Invalid or unavailable storage cannot become active project data.
  }
  return emptyWorkspace();
}

export function saveWorkspace(storage: Storage, previous: Workspace, next: Workspace): Workspace {
  if (next === previous) return previous;
  if (loadWorkspace(storage).revision !== previous.revision) {
    throw new Error('This project changed in another tab. Reload before saving.');
  }
  const committed = { ...next, revision: crypto.randomUUID() };
  storage.setItem(storageKey, JSON.stringify(committed));
  return committed;
}

export function currentSnapshot(state: Workspace): Snapshot | undefined {
  return state.snapshots.find((snapshot) => snapshot.id === state.activeSnapshotId);
}

export function updateBrief(state: Workspace, brief: Brief, journey: string): Workspace {
  const parsed = ResearchContextDraft.safeParse(brief);
  if (!parsed.success) throw new Error('Fix the invalid intake fields before saving.');
  if (state.brief.project && state.brief.project !== parsed.data.project && (state.snapshots.length > 0 || state.drafts.length > 0)) {
    throw new Error('Keep the project slug stable after saving a snapshot or draft.');
  }
  return {
    ...state, brief: parsed.data, journey,
    linkedPath: journey === state.journey ? state.linkedPath : '',
  };
}

export function linkJourney(state: Workspace, path: string): Workspace {
  if (!state.journey || !currentSnapshot(state)?.files.some((file) => file.path === path)) {
    throw new Error('Choose a file from the current revision and supply a journey before linking it.');
  }
  if (state.linkedPath === path) return state;
  return { ...state, linkedPath: path };
}

type GateAction = 'draft' | 'execute' | 'finalise';
interface GateResult {
  status: 'PASS' | 'HOLD' | 'BLOCK';
  reasons: string[];
}

export function evaluateGate(
  state: Workspace,
  gate: Gate,
  action: GateAction,
  scope?: { repository: string; commit: string; confirmed: boolean },
): GateResult {
  if (action === 'draft') return { status: 'PASS', reasons: [] };
  if (gate === 'G05') return { status: 'BLOCK', reasons: ['Live execution is a post-POC action requiring approved instrumentation and privacy controls.'] };

  if (gate === 'G01' && action === 'execute') {
    const missing = [];
    if (scope?.confirmed !== true) missing.push('Confirm read-only scope for this repository and commit.');
    const pin = scope && makePin(scope.repository, scope.commit);
    if (!pin) missing.push('Supply a GitHub repository and the full commit SHA.');
    if (missing.length || !pin) return { status: 'HOLD', reasons: missing };
    const boundRepository = state.snapshots.find((item) => item.source === 'github')?.repository;
    if (boundRepository && boundRepository !== pin.repository) {
      return { status: 'BLOCK', reasons: ['This workspace is already scoped to another repository.'] };
    }
    return { status: 'PASS', reasons: [] };
  }

  if (gate === 'G01') {
    return { status: 'HOLD', reasons: ['A reviewed state snapshot and verified journey mapping are needed for a formal checkpoint.'] };
  }
  const reasons = ['Approved participant evidence and an authenticated research policy are required.'];
  if (gate === 'G02' && !state.brief.decision) reasons.unshift('State the decision the study will inform.');
  if (gate !== 'G02' && !state.brief.hypotheses?.length) reasons.unshift('Record a testable hypothesis.');
  if (gate === 'G04') {
    if (!state.journey) reasons.unshift('Supply the web journey.');
    reasons.push('An agreed protocol and authorised test environment are required.');
  }
  return { status: 'HOLD', reasons };
}

function addSnapshot(state: Workspace, snapshot: Snapshot): Workspace {
  if (state.activeSnapshotId === snapshot.id) return state;
  const previous = currentSnapshot(state);
  const previousFile = previous?.files.find((file) => file.path === state.linkedPath);
  const linkedPath = snapshot.repository === previous?.repository && snapshot.source === previous.source &&
    previousFile && snapshot.files.some((file) => file.path === previousFile.path && file.blob === previousFile.blob)
    ? state.linkedPath : '';
  return {
    ...state,
    activeSnapshotId: snapshot.id,
    snapshots: state.snapshots.some((item) => item.id === snapshot.id) ? state.snapshots : [...state.snapshots, snapshot],
    linkedPath,
  };
}

export function loadFixture(state: Workspace): Workspace {
  return addSnapshot(state, sampleSnapshot());
}

export async function captureSnapshot(
  state: Workspace,
  scope: SourcePin & { confirmed: boolean },
  request: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<Workspace> {
  const result = evaluateGate(state, 'G01', 'execute', scope);
  if (result.status !== 'PASS') throw new Error(result.reasons.join(' '));
  const pin = makePin(scope.repository, scope.commit);
  if (!pin) throw new Error('Invalid repository pin.');
  const existing = state.snapshots.find((item) => item.id === snapshotId('github', pin));
  return addSnapshot(state, existing ?? await fetchGitHubSnapshot(pin, request, signal));
}

export function draftKey(state: Workspace, kind: DraftKind) {
  const { product, decision, audience, research_questions, privacy_posture, hypotheses, constraints } = state.brief;
  return JSON.stringify([
    kind, product, decision, state.journey, privacy_posture,
    hypotheses, kind === 'survey' ? [audience, research_questions, constraints] : null,
    state.linkedPath,
    state.activeSnapshotId,
  ]);
}

export function saveDraft(state: Workspace, kind: DraftKind, content: string): Workspace {
  if (evaluateGate(state, draftTypes[kind].gate, 'draft').status !== 'PASS') return state;
  const key = draftKey(state, kind);
  if (state.drafts.some((draft) => draft.key === key && draft.content === content)) return state;
  const draft: Draft = {
    id: crypto.randomUUID(), key, kind, content,
    snapshotId: state.activeSnapshotId,
    createdAt: new Date().toISOString(),
  };
  return { ...state, drafts: [...state.drafts, draft] };
}
