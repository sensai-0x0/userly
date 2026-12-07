import { lastEventId, llmEvent, type LlmEvent } from '../workflow/llm-http-contracts.ts';

const maxFrameChars = 64_000;
const maxPreviewChars = 24_000;

export class InvalidRunEvent extends Error {}

/** Decode SSE framing separately from the versioned Userly event envelope. */
export async function* readRunEvents(
  stream: ReadableStream<Uint8Array>, signal: AbortSignal, onChunk: () => void = () => {},
): AsyncGenerator<LlmEvent> {
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const abort = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener('abort', abort, { once: true });
  let buffer = '';
  let frame = '';
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done || signal.aborted) return;
      onChunk();
      try {
        buffer += decoder.decode(value, { stream: true });
      } catch {
        throw new InvalidRunEvent('The run stream contains invalid UTF-8.');
      }
      let start = 0;
      for (const match of buffer.matchAll(/\r\n|\r(?!$)|\n/g)) {
        const end = match.index;
        const line = buffer.slice(start, end);
        start = end + match[0].length;
        if (line) {
          frame += line + '\n';
          if (frame.length > maxFrameChars) throw new InvalidRunEvent('The run stream frame is too large.');
        } else if (frame) {
          const event = parseFrame(frame);
          frame = '';
          if (event) yield event;
        }
      }
      buffer = buffer.slice(start);
      if (frame.length + buffer.length > maxFrameChars) throw new InvalidRunEvent('The run stream frame is too large.');
    }
  } finally {
    signal.removeEventListener('abort', abort);
    abort();
    reader.releaseLock();
  }
}

function parseFrame(frame: string): LlmEvent | null {
  const data: string[] = [];
  let id: string | undefined;
  let eventName: string | undefined;
  for (const line of frame.split('\n')) {
    const divider = line.indexOf(':');
    const field = divider < 0 ? line : line.slice(0, divider);
    const value = divider < 0 ? '' : line.slice(divider + 1).replace(/^ /, '');
    if (field === 'data') data.push(value);
    if (field === 'id') id = value;
    if (field === 'event') eventName = value;
  }
  if (!data.length) return null;
  let json: unknown;
  try {
    json = JSON.parse(data.join('\n'));
  } catch {
    throw new InvalidRunEvent('The run stream contains unreadable data.');
  }
  const result = llmEvent.safeParse(json);
  if (!result.success) throw new InvalidRunEvent('The run stream format is incompatible with this version of Userly.');
  const event = result.data;
  if (eventName && eventName !== 'message' && eventName !== event.type) {
    throw new InvalidRunEvent('The run stream event name does not match its data.');
  }
  if (event.durability === 'durable') {
    const cursor = lastEventId.safeParse(id);
    if (!cursor.success || cursor.data !== event.sequence) throw new InvalidRunEvent('The run stream cursor is invalid.');
  } else if (id !== undefined) throw new InvalidRunEvent('A provisional run event carried a replay cursor.');
  return event;
}

export function isTerminalEvent(event: LlmEvent): boolean {
  return event.type === 'run.completed' || event.type === 'run.failed' || event.type === 'run.cancelled';
}

export interface RunPreview {
  seen: number;
  cursor: number;
  text: string;
  taskId: string | null;
  truncated: boolean;
  lastEvent: LlmEvent | null;
  terminal: boolean;
}

export const emptyRunPreview: RunPreview = {
  seen: 0, cursor: 0, text: '', taskId: null, truncated: false, lastEvent: null, terminal: false,
};

export function acceptRunEvent(preview: RunPreview, runId: string, event: LlmEvent): RunPreview {
  if (event.runId !== runId || event.sequence <= preview.seen || preview.terminal) return preview;
  if (event.type === 'text.delta') {
    const text = (preview.taskId === event.data.taskId ? preview.text : '') + event.data.text;
    return {
      ...preview, seen: event.sequence, taskId: event.data.taskId,
      text: text.slice(0, maxPreviewChars),
      truncated: text.length > maxPreviewChars || (preview.taskId === event.data.taskId && preview.truncated),
    };
  }
  const terminal = isTerminalEvent(event);
  const showText = !terminal && event.type !== 'task.started' && event.type !== 'artifact.created' && event.type !== 'artifact.updated';
  return {
    seen: event.sequence, cursor: event.sequence, text: showText ? preview.text : '',
    taskId: showText ? preview.taskId : null, truncated: showText && preview.truncated, lastEvent: event, terminal,
  };
}
