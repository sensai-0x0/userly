/**
 * The learning loop as one trace: product intent → assumptions → research plan
 * → evidence → decision → engineering change → code → outcome → next study.
 * Each link says what supports it. Links with no data source are marked
 * `unsupported` or `not-recorded` with the reason, never inferred. Pure.
 */
import { artifactLibrary } from './artifacts.ts';
import { currentSnapshot } from './workspace-keys.ts';
import type { Workspace } from './workspace.ts';

export type LinkStatus =
  /** Backed by saved inputs. */
  | 'supported'
  /** A plan or proposal exists; it is not evidence. */
  | 'proposed'
  /** Could exist in this workspace, but does not yet. */
  | 'missing'
  /** Cannot be supported here: no evidence source is connected. */
  | 'unsupported'
  /** Happens outside Userly and nothing records it. */
  | 'not-recorded';

export interface TraceLink {
  id: 'intent' | 'assumptions' | 'research' | 'evidence' | 'decision' | 'change' | 'code' | 'outcome';
  label: string;
  status: LinkStatus;
  value: string;
  detail: string;
  href?: string;
}

const drafted = (state: Workspace, kinds: readonly string[]) =>
  artifactLibrary(state).filter((artifact) => kinds.includes(artifact.kind) && artifact.status !== 'none');

export function traceChain(state: Workspace): TraceLink[] {
  const research = drafted(state, ['survey', 'pmf', 'usability']);
  const memo = drafted(state, ['decision'])[0];
  const issue = drafted(state, ['issue'])[0];
  const snapshot = currentSnapshot(state);
  const hypotheses = state.brief.hypotheses ?? [];
  return [
    {
      id: 'intent', label: 'Product intent', href: '#studio',
      status: state.brief.decision ? 'supported' : 'missing',
      value: state.brief.decision ?? 'No decision framed yet',
      detail: state.brief.decision ? 'The decision this research informs.' : 'Frame the decision in the Studio.',
    },
    {
      id: 'assumptions', label: 'Assumptions', href: '#studio',
      status: hypotheses.length ? 'proposed' : 'missing',
      value: hypotheses.length ? hypotheses.join('; ') : 'None recorded',
      detail: hypotheses.length ? 'Beliefs to test. Untested until evidence says otherwise.' : 'Record what you believe could be wrong.',
    },
    {
      id: 'research', label: 'Research plan', href: '#studio/artifacts',
      status: research.length ? 'proposed' : 'missing',
      value: research.length ? research.map((item) => item.title + (item.status === 'stale' ? ' (inputs changed)' : '')).join(', ') : 'No research drafted',
      detail: research.length ? 'Plans for how to learn. They are not evidence.' : 'Draft a survey guide, experiment or protocol.',
    },
    {
      id: 'evidence', label: 'Evidence', href: '#knowledge/activities',
      status: 'unsupported',
      value: 'No participant evidence',
      detail: 'Evidence arrives through research activities, which are not connected to this workspace. Nothing after this point can rest on evidence yet.',
    },
    {
      id: 'decision', label: 'Product decision', href: '#studio/artifacts/decision',
      status: memo ? 'proposed' : 'missing',
      value: memo ? 'Decision memo drafted' : 'No decision memo',
      detail: memo ? 'A recommendation, not an approved decision. Approval needs an independent reviewer in the workflow service.' : 'Draft the decision memo once the protocol exists.',
    },
    {
      id: 'change', label: 'Engineering change', href: '#studio/artifacts/issue',
      status: issue ? 'proposed' : 'missing',
      value: issue ? 'Delivery issue drafted' : 'No delivery issue',
      detail: issue ? 'Proposed to engineering. No delivery tracker is connected, so progress after this is not recorded.' : 'Draft the delivery issue after the memo.',
    },
    {
      id: 'code', label: 'Where it lands', href: '#studio/codebase',
      status: state.linkedPath && snapshot ? 'supported' : 'missing',
      value: state.linkedPath && snapshot ? `${state.linkedPath} in ${snapshot.repository} at ${snapshot.commit.slice(0, 12)}` : 'No journey file linked',
      detail: state.linkedPath && snapshot ? 'The file an engineer would change, at an exact commit.' : 'Pin the code and link the journey file.',
    },
    {
      id: 'outcome', label: 'Measured outcome', href: '#library/G05',
      status: 'not-recorded',
      value: 'Not measured',
      detail: 'No product analytics are connected. When they are, a change in a metric shows association; only a controlled comparison shows cause.',
    },
  ];
}

export type OutcomeStage = 'proposed' | 'approved' | 'in-progress' | 'implemented' | 'measured';

export interface OutcomeStep { id: OutcomeStage; label: string; reached: boolean; source: string }

/** Delivery stages for the engineering change. Only what Userly records can be reached. */
export function outcomeStages(state: Workspace): OutcomeStep[] {
  const proposed = drafted(state, ['issue']).length > 0;
  return [
    { id: 'proposed', label: 'Proposed', reached: proposed, source: proposed ? 'Delivery issue drafted in this browser.' : 'Draft the delivery issue.' },
    { id: 'approved', label: 'Approved', reached: false, source: 'Not recorded. Needs an independent reviewer in the workflow service.' },
    { id: 'in-progress', label: 'In progress', reached: false, source: 'Not recorded. No delivery tracker is connected.' },
    { id: 'implemented', label: 'Implemented', reached: false, source: 'Not recorded. No delivery tracker is connected.' },
    { id: 'measured', label: 'Measured', reached: false, source: 'Not recorded. No product analytics are connected.' },
  ];
}
