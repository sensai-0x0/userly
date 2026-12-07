// HTTP routing for the agent interview under /api/v1/projects/:id/interview. Returns false when
// the route is not an interview route so other routers keep handling it.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Principal } from './auth.ts';
import { maxAudioBytes } from '../src/workflow/interview.ts';
import { notFound, WorkflowError } from './errors.ts';
import type { InterviewService } from './interview-service.ts';

type Send = (response: ServerResponse, status: number, body: unknown) => void;
type ReadJson = (request: IncomingMessage) => Promise<unknown>;

export interface InterviewRoute {
  readonly method: string;
  readonly parts: readonly string[];
  readonly principal: Principal;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
}

export async function routeInterview(service: InterviewService, route: InterviewRoute, send: Send, readJson: ReadJson): Promise<boolean> {
  const { method, parts, principal, request, response } = route;
  const [id, resource, sub, subId] = parts;
  if (resource !== 'interview') return false;
  if (method === 'GET' && parts.length === 2) {
    send(response, 200, await service.view(principal, id));
  } else if (method === 'POST' && sub === 'turns' && parts.length === 3) {
    send(response, 200, await service.turn(principal, id, await readJson(request)));
  } else if (method === 'POST' && sub === 'transcribe' && parts.length === 3) {
    const language = new URL(request.url ?? '/', 'http://localhost').searchParams.get('language') ?? undefined;
    send(response, 200, await service.transcribe(principal, id, request.headers['content-type'] ?? '', () => readAudio(request), languageTag(language)));
  } else if (method === 'POST' && sub === 'proposals' && subId !== undefined && parts.length === 4) {
    send(response, 200, await service.act(principal, id, subId, await readJson(request)));
  } else {
    notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
  }
  return true;
}

/** A BCP 47-style tag such as `en` or `en-AU`; anything else is ignored. */
function languageTag(value: string | undefined): string | undefined {
  return value && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(value) ? value : undefined;
}

/** Read a raw audio body, refusing anything over the limit as soon as it is exceeded. */
async function readAudio(request: IncomingMessage): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxAudioBytes) throw new WorkflowError(413, 'AUDIO_TOO_LARGE', 'Recordings are limited to 10 MB. Try a shorter answer.');
    chunks.push(buffer);
  }
  return new Uint8Array(Buffer.concat(chunks));
}
