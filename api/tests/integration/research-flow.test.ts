// End-to-end research workflow through the HTTP API: project -> consent -> participant ->
// invitation -> interview import -> synthesis -> independent review -> publication.
import { beforeEach, describe, expect, test } from 'bun:test';
import { createHarness, type Harness } from '../helpers.ts';

const PARTICIPANT = '11111111-1111-4111-8111-111111111111';

let h: Harness;
let author: string;
let reviewer: string;

const idem = (key: string) => ({ 'Idempotency-Key': key });

async function createProject(): Promise<string> {
  const res = await h.request('POST', '/v1/projects', { token: author, body: { name: 'Search UX' } });
  expect(res.status).toBe(201);
  const project = (await res.json()) as { id: string; phase: string; state: string };
  expect(res.headers.get('Location')).toBe(`/v1/projects/${project.id}`);
  expect(project).toMatchObject({ phase: 'IDEATION', state: 'ACTIVE' });
  return project.id;
}

async function recordConsent(projectId: string, purposes: string[], granted = true): Promise<string> {
  const res = await h.request('POST', `/v1/projects/${projectId}/consents`, {
    token: author,
    body: { participant_id: PARTICIPANT, purposes, granted, recorded_at: '2026-12-06T09:00:00Z' },
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

beforeEach(async () => {
  h = createHarness();
  author = await h.token('alice', 'author');
  reviewer = await h.token('rob', 'reviewer');
});

describe('research workflow', () => {
  test('runs from consent to publication with gates enforced', async () => {
    const projectId = await createProject();
    const consentId = await recordConsent(projectId, ['contact', 'interview', 'transcription', 'ai_analysis']);

    const upsert = await h.request('POST', `/v1/projects/${projectId}/participants`, {
      token: author,
      headers: idem('p-1'),
      body: { email: 'Pat@Example.com', name: 'Pat', consent_id: consentId },
    });
    expect(upsert.status).toBe(202);
    const job = (await upsert.json()) as { id: string; state: string };
    expect(job.state).toBe('INACTIVE');
    expect(upsert.headers.get('Location')).toBe(`/v1/jobs/${job.id}`);

    const invite = await h.request('POST', `/v1/projects/${projectId}/invitations`, {
      token: author,
      headers: idem('i-1'),
      body: { participant_id: PARTICIPANT, template_id: 'invite', consent_id: consentId },
    });
    expect(invite.status).toBe(202);

    const imported = await h.request('POST', `/v1/projects/${projectId}/interviews/imports`, {
      token: author,
      headers: idem('k-1'),
      body: { external_id: 'iv_1', consent_id: consentId },
    });
    expect(imported.status).toBe(202);

    expect(await h.worker.drain()).toBe(3);
    expect(h.calls['attio.assertPerson']?.[0]?.[0]).toMatchObject({ email: 'pat@example.com', name: 'Pat' });
    expect(h.calls['brevo.sendTemplate']?.[0]?.[0]).toMatchObject({ templateId: 11, email: 'pat@example.com' });

    const finished = await h.request('GET', `/v1/jobs/${job.id}`, { token: author });
    expect(((await finished.json()) as { state: string }).state).toBe('FINISHED');

    const evidenceRes = await h.request('GET', `/v1/projects/${projectId}/evidence?limit=1`, { token: author });
    const firstPage = (await evidenceRes.json()) as { id: string }[];
    expect(firstPage).toHaveLength(1);
    const cursor = evidenceRes.headers.get('X-Next-Cursor');
    expect(cursor).toBeTruthy();
    const secondPage = (await (
      await h.request('GET', `/v1/projects/${projectId}/evidence?limit=1&cursor=${cursor}`, { token: author })
    ).json()) as { id: string }[];
    expect(secondPage).toHaveLength(1);
    const evidenceIds = [firstPage[0]!.id, secondPage[0]!.id];

    const synth = await h.request('POST', `/v1/projects/${projectId}/syntheses`, {
      token: author,
      headers: idem('s-1'),
      body: { evidence_ids: evidenceIds, research_question: 'Why do people abandon search?' },
    });
    expect(synth.status).toBe(202);
    await h.worker.drain();

    const findings = (await (await h.request('GET', `/v1/projects/${projectId}/findings`, { token: author })).json()) as {
      id: string;
      status: string;
      evidence_ids: string[];
    }[];
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ status: 'draft', evidence_ids: evidenceIds });
    const findingId = findings[0]!.id;

    const premature = await h.request('POST', `/v1/projects/${projectId}/publications`, {
      token: author,
      headers: idem('n-0'),
      body: { finding_ids: [findingId], destination_key: 'reports' },
    });
    expect(premature.status).toBe(409);
    expect(((await premature.json()) as { code: string }).code).toBe('FINDINGS_NOT_APPROVED');

    const review = await h.request('POST', `/v1/projects/${projectId}/findings/${findingId}/review`, {
      token: reviewer,
      body: { decision: 'approved', reason: 'Two independent quotes support it.' },
    });
    expect(review.status).toBe(200);
    expect(((await review.json()) as { status: string }).status).toBe('approved');

    const publish = await h.request('POST', `/v1/projects/${projectId}/publications`, {
      token: author,
      headers: idem('n-1'),
      body: { finding_ids: [findingId], destination_key: 'reports' },
    });
    expect(publish.status).toBe(202);
    await h.worker.drain();
    expect(h.calls['notion.publishPage']?.[0]?.[0]).toMatchObject({ dataSourceId: 'ds_1' });

    const graph = (await (await h.request('GET', `/v1/projects/${projectId}/dependency-graph`, { token: author })).json()) as {
      nodes: unknown[];
      edges: { from: string; to: string }[];
    };
    expect(graph.nodes.length).toBe(5);
    expect(graph.edges.length).toBeGreaterThanOrEqual(2);
  });

  test('a reviewer cannot approve their own finding and authors cannot review', async () => {
    const projectId = await createProject();
    const consentId = await recordConsent(projectId, ['interview', 'transcription', 'ai_analysis']);
    await h.request('POST', `/v1/projects/${projectId}/interviews/imports`, {
      token: author,
      headers: idem('k'),
      body: { external_id: 'iv_1', consent_id: consentId },
    });
    await h.worker.drain();
    const evidence = (await (await h.request('GET', `/v1/projects/${projectId}/evidence`, { token: author })).json()) as { id: string }[];
    const operator = await h.token('rob', 'operator');
    await h.request('POST', `/v1/projects/${projectId}/syntheses`, {
      token: operator,
      headers: idem('s'),
      body: { evidence_ids: evidence.map((item) => item.id), research_question: 'Q?' },
    });
    await h.worker.drain();
    const [finding] = (await (await h.request('GET', `/v1/projects/${projectId}/findings`, { token: author })).json()) as { id: string }[];

    const self = await h.request('POST', `/v1/projects/${projectId}/findings/${finding!.id}/review`, {
      token: reviewer,
      body: { decision: 'approved', reason: 'ok' },
    });
    expect(self.status).toBe(403);
    expect(((await self.json()) as { code: string }).code).toBe('INDEPENDENT_REVIEW_REQUIRED');

    const byAuthor = await h.request('POST', `/v1/projects/${projectId}/findings/${finding!.id}/review`, {
      token: author,
      body: { decision: 'approved', reason: 'ok' },
    });
    expect(byAuthor.status).toBe(403);
  });

  test('consent gates: missing purpose blocks, withdrawal stops a queued job', async () => {
    const projectId = await createProject();
    const contactOnly = await recordConsent(projectId, ['contact']);

    const blocked = await h.request('POST', `/v1/projects/${projectId}/interviews/imports`, {
      token: author,
      headers: idem('k'),
      body: { external_id: 'iv_1', consent_id: contactOnly },
    });
    expect(blocked.status).toBe(403);
    expect(((await blocked.json()) as { code: string }).code).toBe('CONSENT_PURPOSE_MISSING');

    await h.request('POST', `/v1/projects/${projectId}/participants`, {
      token: author,
      headers: idem('p'),
      body: { email: 'pat@example.com', consent_id: contactOnly },
    });
    const invite = await h.request('POST', `/v1/projects/${projectId}/invitations`, {
      token: author,
      headers: idem('i'),
      body: { participant_id: PARTICIPANT, template_id: 'invite', consent_id: contactOnly },
    });
    const inviteJob = (await invite.json()) as { id: string };

    h.clock.advance(1000);
    await recordConsent(projectId, ['contact'], false);
    await h.worker.drain();

    const job = (await (await h.request('GET', `/v1/jobs/${inviteJob.id}`, { token: author })).json()) as {
      state: string;
      error: { code: string };
    };
    expect(job.state).toBe('ERROR');
    expect(job.error.code).toBe('CONSENT_NOT_GRANTED');
    expect(h.calls['brevo.sendTemplate']).toBeUndefined();
  });

  test('deletion withdraws consent, redacts evidence, and erases contact details', async () => {
    const projectId = await createProject();
    const consentId = await recordConsent(projectId, ['contact', 'interview', 'transcription']);
    await h.request('POST', `/v1/projects/${projectId}/participants`, {
      token: author,
      headers: idem('p'),
      body: { email: 'pat@example.com', consent_id: consentId },
    });
    await h.request('POST', `/v1/projects/${projectId}/interviews/imports`, {
      token: author,
      headers: idem('k'),
      body: { external_id: 'iv_1', consent_id: consentId },
    });
    await h.worker.drain();

    const deletion = await h.request('POST', `/v1/projects/${projectId}/privacy/deletion-jobs`, {
      token: author,
      headers: idem('d'),
      body: { participant_id: PARTICIPANT },
    });
    expect(deletion.status).toBe(202);
    await h.worker.drain();

    expect(h.calls['attio.deletePerson']?.[0]).toEqual(['rec_1']);
    expect(h.calls['brevo.deleteContact']?.[0]).toEqual(['pat@example.com']);
    const evidence = (await (await h.request('GET', `/v1/projects/${projectId}/evidence`, { token: author })).json()) as {
      content: string;
    }[];
    expect(evidence.every((item) => item.content.startsWith('[redacted'))).toBe(true);
    const participant = h.container.repos.participants.findById(projectId, PARTICIPANT);
    expect(participant?.email_encrypted).toBeNull();
    expect(participant?.deleted_at).not.toBeNull();
  });

  test('phase transitions advance one step and require approved findings past DISCOVERY', async () => {
    const projectId = await createProject();
    const skip = await h.request('POST', `/v1/projects/${projectId}/phase-transitions`, {
      token: author,
      headers: idem('t0'),
      body: { target_phase: 'POC' },
    });
    expect(skip.status).toBe(409);
    expect(((await skip.json()) as { code: string }).code).toBe('PHASE_SKIP');

    const next = await h.request('POST', `/v1/projects/${projectId}/phase-transitions`, {
      token: author,
      headers: idem('t1'),
      body: { target_phase: 'DISCOVERY' },
    });
    expect(next.status).toBe(202);
    await h.worker.drain();
    const project = (await (await h.request('GET', `/v1/projects/${projectId}`, { token: author })).json()) as { phase: string };
    expect(project.phase).toBe('DISCOVERY');

    const gated = await h.request('POST', `/v1/projects/${projectId}/phase-transitions`, {
      token: author,
      headers: idem('t2'),
      body: { target_phase: 'POC' },
    });
    expect(gated.status).toBe(409);
    expect(((await gated.json()) as { code: string }).code).toBe('PHASE_PREREQUISITE');
  });
});
