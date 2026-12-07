// HTTP routing for the stage documentation API under /api/v1/projects/:id/… Returns false when the
// route is not a stage route so the research routes keep handling it.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Principal } from './auth.ts';
import { lifecycleStage } from '../src/workflow/lifecycle.ts';
import { notFound, parse } from './errors.ts';
import * as documents from './stage-documents.ts';
import type { StageService } from './stage-service.ts';

type Send = (response: ServerResponse, status: number, body: unknown) => void;
type ReadJson = (request: IncomingMessage) => Promise<unknown>;

export interface StageRoute {
  readonly method: string;
  readonly parts: readonly string[];
  readonly principal: Principal;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
}

function sendMarkdown(response: ServerResponse, filename: string, body: string) {
  response.writeHead(200, {
    'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'attachment; filename="' + filename.replace(/[^a-z0-9_.-]/gi, '_') + '"',
  });
  response.end(body);
}

const stageCommands = new Set(['start', 'input', 'cancel', 'retry', 'reset', 'reopen', 'complete', 'approve']);

export async function routeStages(service: StageService, route: StageRoute, send: Send, readJson: ReadJson): Promise<boolean> {
  const { method, parts, principal, request, response } = route;
  const [id, resource, stage, sub, subId, action] = parts;
  if (resource === 'workspace' && parts.length === 2 && method === 'GET') {
    send(response, 200, await service.workspace(principal, id));
    return true;
  }
  if (resource === 'context' && parts.length === 2) {
    if (method === 'GET') send(response, 200, await documents.getContext(service, principal, id));
    else if (method === 'POST') send(response, 200, await documents.updateContext(service, principal, id, await readJson(request)));
    else return false;
    return true;
  }
  if (resource === 'activity' && parts.length === 2 && method === 'GET') {
    send(response, 200, await documents.activity(service, principal, id));
    return true;
  }
  if (resource === 'runs' && parts.length === 3 && method === 'GET') {
    send(response, 200, await documents.getRun(service, principal, id, stage));
    return true;
  }
  if (resource !== 'stages' || stage === undefined) return false;
  if (method === 'GET') {
    if (parts.length === 3) send(response, 200, await service.stage(principal, id, parse(lifecycleStage, stage)));
    else if (sub === 'document' && parts.length <= 5) send(response, 200, await documents.getDocument(service, principal, id, stage, subId));
    else if (sub === 'export' && parts.length === 4) sendMarkdown(response, id + '-' + stage + '.md', await documents.exportDocument(service, principal, id, stage));
    else notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
    return true;
  }
  if (method === 'PUT' && sub === 'sections' && parts.length === 5) {
    send(response, 200, await documents.editSection(service, principal, id, stage, subId, await readJson(request)));
    return true;
  }
  if (method !== 'POST') return false;
  if (sub === 'enhancement' && parts.length === 4) {
    const cancellation = new AbortController();
    const abort = () => cancellation.abort();
    response.once('close', abort);
    try {
      const result = await service.enhance(principal, id, stage, await readJson(request), cancellation.signal);
      if (!response.destroyed) send(response, 200, result);
    } finally {
      response.off('close', abort);
    }
    return true;
  }
  if (sub === 'sections' && action === 'regenerate' && parts.length === 6) {
    send(response, 202, await service.regenerate(principal, id, stage, subId, await readJson(request)));
    return true;
  }
  if (sub === 'conflicts' && subId === 'resolve' && parts.length === 5) {
    send(response, 200, await documents.resolveConflict(service, principal, id, stage, await readJson(request)));
    return true;
  }
  if (parts.length !== 4 || !stageCommands.has(sub)) notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
  const body = await readJson(request);
  const result = sub === 'start' ? await service.start(principal, id, stage, body)
    : sub === 'retry' ? await service.retry(principal, id, stage, body)
      : sub === 'cancel' ? await service.cancel(principal, id, stage, body)
        : sub === 'input' ? await service.provideInput(principal, id, stage, body)
          : sub === 'complete' ? await service.complete(principal, id, stage, body)
            : sub === 'approve' ? await documents.approve(service, principal, id, stage, body)
              : await service.simple(principal, id, stage, body, sub === 'reset' ? 'RESET' : 'REOPEN');
  send(response, sub === 'start' || sub === 'retry' ? 202 : 200, result);
  return true;
}
