import { FeedbackEvent } from "../schemas/feedback";
import { systemClock, type Clock } from "../util/clock";
import { appendJsonl, readJsonl } from "../util/jsonl";

export type FeedbackInput = Omit<FeedbackEvent, "id" | "at">;

export function readFeedback(path: string): FeedbackEvent[] {
  return readJsonl(path).map((raw, i) => {
    const r = FeedbackEvent.safeParse(raw);
    if (!r.success) throw new Error(`${path} line ${i + 1}: invalid feedback event`);
    return r.data;
  });
}

const nextId = (events: readonly FeedbackEvent[]) =>
  `F${events.reduce((max, e) => Math.max(max, Number(e.id.slice(1))), 0) + 1}`;

/** Builds and validates the next event against the existing log. Pure. */
export function buildEvent(existing: readonly FeedbackEvent[], input: unknown, clock: Clock = systemClock): FeedbackEvent {
  const candidate = { ...(input as object), id: nextId(existing), at: clock().toISOString() };
  const r = FeedbackEvent.safeParse(candidate);
  if (!r.success) {
    throw new Error(`invalid feedback event: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  }
  const ev = r.data;
  if (ev.loop === "fast" && ev.scope === "global") {
    throw new Error("fast loop events are limited to task or project scope");
  }
  if (ev.kind === "reversal" && !ev.supersedes) throw new Error("a reversal must name the event it supersedes");
  if (ev.supersedes && !existing.some((e) => e.id === ev.supersedes)) {
    throw new Error(`supersedes ${ev.supersedes}, which is not in the log`);
  }
  return ev;
}

/** Validates and appends one event (CA-04). Returns the stored event. */
export function appendFeedback(path: string, input: unknown, clock: Clock = systemClock): FeedbackEvent {
  const ev = buildEvent(readFeedback(path), input, clock);
  appendJsonl(path, ev);
  return ev;
}

/** Events not superseded by a later event. */
export function activeFeedback(events: readonly FeedbackEvent[]): FeedbackEvent[] {
  const superseded = new Set(events.flatMap((e) => (e.supersedes ? [e.supersedes] : [])));
  return events.filter((e) => !superseded.has(e.id));
}
