// End-to-end research workflow through this API with the real workflow server as the owner of
// projects, phases, findings and reviews (ADR 0004): consent -> participant -> invitation ->
// interview import -> synthesis draft -> workflow review -> publication.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHarness, createProject, type Harness } from '../helpers.ts';

const PARTICIPANT = '11111111-1111-4111-8111-111111111111';
const PROJECT = 'search-ux';

let h: Harness;
let author: string;
let reviewer: string;

const idem = (key: string) => ({ 'Idempotency-Key': key });
const codeOf = async (res: Response) => ((await res.json()) as { code: string }).code;

async function recordConsent(projectId: string, purposes: string[], granted = true): Promise<string> {
  const res = await h.request('POST', `/v1/projects/${projectId}/consents`, {
    token: author,
    body: { participant_id: PARTICIPANT, purposes, granted, recorded_at: '2026-12-06T09:00:00Z' },
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

async function importInterview(projectId: string, consentId: string, key = 'k-1') {
  const res = await h.request('POST', `/v1/projects/${projectId}/interviews/imports`, {
    token: author,
    headers: idem(key),
    body: { external_id: 'iv_1', consent_id: consentId },
  });
  expect(res.status).toBe(202);
}

beforeEach(async () => {
  h = await createHarness();
  author = h.token('alice');
  reviewer = h.token('rob');
});
afterEach(() => h.close());

describe('research workflow', () => {
  test('runs from consent to publication with review owned by the workflow gate', async () => {
    const { artifactId, digest, revision } = await h.workflow.seedReport(PROJECT);
    const consentId = await recordConsent(PROJECT, ['contact', 'interview', 'transcription', 'ai_analysis']);

    const upsert = await h.request('POST', `/v1/projects/${PROJECT}/participants`, {
      token: author,
      headers: idem('p-1'),
      body: { email: 'Pat@Example.com', name: 'Pat', consent_id: consentId },
    });
    expect(upsert.status).toBe(202);
    const job = (await upsert.json()) as { id: string; state: string; project_id: string };
    expect(job).toMatchObject({ state: 'INACTIVE', project_id: PROJECT });
    expect(upsert.headers.get('Location')).toBe(`/v1/jobs/${job.id}`);

    const invite = await h.request('POST', `/v1/projects/${PROJECT}/invitations`, {
      token: author,
      headers: idem('i-1'),
      body: { participant_id: PARTICIPANT, template_id: 'invite', consent_id: consentId },
    });
    expect(invite.status).toBe(202);
    await importInterview(PROJECT, consentId);

    expect(await h.worker.drain()).toBe(3);
    expect(h.calls['attio.assertPerson']?.[0]?.[0]).toMatchObject({ email: 'pat@example.com', name: 'Pat' });
    expect(h.calls['brevo.sendTemplate']?.[0]?.[0]).toMatchObject({ templateId: 11, email: 'pat@example.com' });
    const finished = await h.request('GET', `/v1/jobs/${job.id}`, { token: author });
    expect(((await finished.json()) as { state: string }).state).toBe('FINISHED');

    const evidenceRes = await h.request('GET', `/v1/projects/${PROJECT}/evidence?limit=1`, { token: author });
    const firstPage = (await evidenceRes.json()) as { id: string }[];
    const cursor = evidenceRes.headers.get('X-Next-Cursor');
    expect(cursor).toBeTruthy();
    const secondPage = (await (await h.request('GET', `/v1/projects/${PROJECT}/evidence?limit=1&cursor=${cursor}`, { token: author })).json()) as { id: string }[];
    const evidenceIds = [firstPage[0]!.id, secondPage[0]!.id];

    const synth = await h.request('POST', `/v1/projects/${PROJECT}/syntheses`, {
      token: author,
      headers: idem('s-1'),
      body: { evidence_ids: evidenceIds, research_question: 'Why do people abandon search?' },
    });
    expect(synth.status).toBe(202);
    const synthJob = (await synth.json()) as { id: string };
    await h.worker.drain();
    const synthDone = (await (await h.request('GET', `/v1/jobs/${synthJob.id}`, { token: author })).json()) as { result_id: string };
    const draft = (await (await h.request('GET', `/v1/projects/${PROJECT}/syntheses/${synthDone.result_id}`, { token: author })).json()) as {
      findings: { evidence_ids: string[] }[];
    };
    expect(draft.findings[0]?.evidence_ids).toEqual(evidenceIds);

    const findings = (await (await h.request('GET', `/v1/projects/${PROJECT}/findings`, { token: author })).json()) as {
      id: string;
      artifact_id: string;
      status: string;
    }[];
    expect(findings).toEqual([expect.objectContaining({ id: 'filters-reset', artifact_id: artifactId, status: 'draft' })]);

    const premature = await h.request('POST', `/v1/projects/${PROJECT}/publications`, {
      token: author,
      headers: idem('n-0'),
      body: { artifact_id: artifactId, destination_key: 'reports' },
    });
    expect(premature.status).toBe(409);
    expect(await codeOf(premature)).toBe('FINDINGS_NOT_APPROVED');

    const review = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, {
      token: reviewer,
      body: { key: 'review-1', expected_revision: revision, phase: 'synthesis', action: 'review_ux_report', data: { artifactId, digest, rationale: 'Two quotes support it.' } },
    });
    expect(review.status).toBe(200);
    expect((await review.json()) as object).toMatchObject({ project: { revision: revision + 1 }, entry: { action: 'review_ux_report', actor: 'rob' }, replayed: false });

    const approved = (await (await h.request('GET', `/v1/projects/${PROJECT}/findings`, { token: author })).json()) as { status: string }[];
    expect(approved[0]?.status).toBe('approved');

    const publish = await h.request('POST', `/v1/projects/${PROJECT}/publications`, {
      token: author,
      headers: idem('n-1'),
      body: { artifact_id: artifactId, destination_key: 'reports' },
    });
    expect(publish.status).toBe(202);
    await h.worker.drain();
    expect(h.calls['notion.publishPage']?.[0]?.[0]).toMatchObject({
      dataSourceId: 'ds_1',
      title: expect.stringContaining('Search UX'),
      findings: [{ claim: expect.stringContaining('Filters reset'), evidenceIds: ['E1'] }],
    });

    const graph = (await (await h.request('GET', `/v1/projects/${PROJECT}/dependency-graph`, { token: author })).json()) as {
      nodes: unknown[];
      edges: unknown[];
    };
    expect(graph.nodes.length).toBe(5);
    expect(graph.edges.length).toBeGreaterThanOrEqual(1);
  });

  test('the workflow gate enforces independent review; this API has no review of its own', async () => {
    const { artifactId, digest, revision } = await h.workflow.seedReport(PROJECT, 'rob');
    const command = { key: 'review-x', expected_revision: revision, phase: 'synthesis', action: 'review_ux_report', data: { artifactId, digest, rationale: 'ok' } };

    const self = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: reviewer, body: command });
    expect(self.status).toBe(403);
    expect(await codeOf(self)).toBe('SELF_REVIEW');

    const byAuthor = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: author, body: { ...command, key: 'review-y' } });
    expect(byAuthor.status).toBe(403);

    const byOperator = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: h.token('ops'), body: { ...command, key: 'review-z' } });
    expect(byOperator.status).toBe(403);
    expect(await codeOf(byOperator)).toBe('ROLE_DENIED');

    expect((await h.request('POST', `/v1/projects/${PROJECT}/findings/filters-reset/review`, { token: reviewer, body: {} })).status).toBe(404);
  });

  test('phase changes are workflow commands: gated, replayable and journalled once by the owner', async () => {
    await createProject(h);
    const intent = {
      problem: 'Searchers abandon results.', decision: 'Decide whether to rebuild filters.', audience: ['Returning shoppers'],
      journey: 'Search and filter', questions: ['Why do filters reset?'], constraints: [],
    };
    const command = { key: 'intent-1', expected_revision: 0, phase: 'ideation', action: 'draft_research_intent', data: intent };

    const first = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: author, body: command });
    expect(first.status).toBe(200);
    expect((await first.json()) as object).toMatchObject({ project: { revision: 1 }, replayed: false });
    const replay = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: author, body: command });
    expect(((await replay.json()) as { replayed: boolean }).replayed).toBe(true);

    const stale = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: author, body: { ...command, key: 'intent-2' } });
    expect(stale.status).toBe(409);
    const invalid = await h.request('POST', `/v1/projects/${PROJECT}/workflow-commands`, { token: author, body: { ...command, phase: 'NOT A PHASE' } });
    expect(invalid.status).toBe(422);

    const project = (await (await h.request('GET', `/v1/projects/${PROJECT}`, { token: author })).json()) as {
      revision: number;
      phases: { phase: string; state: string }[];
    };
    expect(project.revision).toBe(1);
    expect(project.phases.find((phase) => phase.phase === 'ideation')?.state).toBe('intent_drafted');

    const audit = (await (await h.request('GET', '/v1/audit-events', { token: h.token('ops') })).json()) as { action: string }[];
    expect(audit.some((event) => event.action.includes('intent'))).toBe(false);
  });

  test('consent gates: missing purpose blocks, withdrawal stops a queued job', async () => {
    await createProject(h);
    const contactOnly = await recordConsent(PROJECT, ['contact']);

    const blocked = await h.request('POST', `/v1/projects/${PROJECT}/interviews/imports`, {
      token: author,
      headers: idem('k'),
      body: { external_id: 'iv_1', consent_id: contactOnly },
    });
    expect(blocked.status).toBe(403);
    expect(await codeOf(blocked)).toBe('CONSENT_PURPOSE_MISSING');

    await h.request('POST', `/v1/projects/${PROJECT}/participants`, {
      token: author,
      headers: idem('p'),
      body: { email: 'pat@example.com', consent_id: contactOnly },
    });
    const invite = await h.request('POST', `/v1/projects/${PROJECT}/invitations`, {
      token: author,
      headers: idem('i'),
      body: { participant_id: PARTICIPANT, template_id: 'invite', consent_id: contactOnly },
    });
    const inviteJob = (await invite.json()) as { id: string };

    h.clock.advance(1000);
    await recordConsent(PROJECT, ['contact'], false);
    await h.worker.drain();

    const job = (await (await h.request('GET', `/v1/jobs/${inviteJob.id}`, { token: author })).json()) as { state: string; error: { code: string } };
    expect(job.state).toBe('ERROR');
    expect(job.error.code).toBe('CONSENT_NOT_GRANTED');
    expect(h.calls['brevo.sendTemplate']).toBeUndefined();
  });

  test('deletion withdraws consent, redacts evidence, and erases contact details', async () => {
    await createProject(h);
    const consentId = await recordConsent(PROJECT, ['contact', 'interview', 'transcription']);
    await h.request('POST', `/v1/projects/${PROJECT}/participants`, {
      token: author,
      headers: idem('p'),
      body: { email: 'pat@example.com', consent_id: consentId },
    });
    await importInterview(PROJECT, consentId, 'k');
    await h.worker.drain();

    const deletion = await h.request('POST', `/v1/projects/${PROJECT}/privacy/deletion-jobs`, {
      token: author,
      headers: idem('d'),
      body: { participant_id: PARTICIPANT },
    });
    expect(deletion.status).toBe(202);
    await h.worker.drain();

    expect(h.calls['attio.deletePerson']?.[0]).toEqual(['rec_1']);
    expect(h.calls['brevo.deleteContact']?.[0]).toEqual(['pat@example.com']);
    const evidence = (await (await h.request('GET', `/v1/projects/${PROJECT}/evidence`, { token: author })).json()) as { content: string }[];
    expect(evidence.length).toBeGreaterThan(0);
    expect(evidence.every((item) => item.content.startsWith('[redacted'))).toBe(true);
    const participant = await h.container.store.participants.findById(PROJECT, PARTICIPANT);
    expect(participant?.email_encrypted).toBeNull();
    expect(participant?.deleted_at).not.toBeNull();
  });
});
