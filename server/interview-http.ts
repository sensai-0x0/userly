// HTTP routing for the agent interview under /api/v1/projects/:id/interview. Returns false when
// the route is not an interview route so other routers keep handling it.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Principal } from './auth.ts';
import { notFound } from './errors.ts';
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
  } else if (method === 'POST' && sub === 'proposals' && subId !== undefined && parts.length === 4) {
    send(response, 200, await service.act(principal, id, subId, await readJson(request)));
  } else {
    notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
  }
  return true;
}
