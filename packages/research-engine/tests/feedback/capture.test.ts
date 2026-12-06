import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { activeFeedback, appendFeedback, buildEvent, readFeedback } from "../../src/feedback/capture";
import { fixedClock } from "../fixture-dir";

let dir = "";
const file = () => join(dir, "feedback.jsonl");
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));
const fresh = () => { dir = mkdtempSync(join(tmpdir(), "fb-")); };

const input = (over: Record<string, unknown> = {}) => ({
  loop: "fast", kind: "correction", scope: "project:demo", summary: "Audience is tier-1 analysts",
  provenance: { actor: "human:user", evidence: ["human:intake-answer"] }, ...over,
});

describe("buildEvent", () => {
  test("assigns the next id and the injected time", () => {
    const ev = buildEvent([], input(), fixedClock());
    expect(ev.id).toBe("F1");
    expect(ev.at).toBe("2026-12-04T10:00:00.000Z");
  });

  test("uses the system time when no clock is injected", () => {
    const before = Date.now();
    const event = buildEvent([], input());
    expect(Date.parse(event.at)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(event.at)).toBeLessThanOrEqual(Date.now());
  });
});

describe("appendFeedback", () => {
  test("appends events with sequential ids", () => {
    fresh();
    appendFeedback(file(), input(), fixedClock());
    const second = appendFeedback(file(), input({ kind: "outcome" }), fixedClock());
    expect(second.id).toBe("F2");
    expect(readFeedback(file())).toHaveLength(2);
  });
  test("never rewrites existing lines (append-only)", () => {
    fresh();
    appendFeedback(file(), input(), fixedClock());
    const before = readFileSync(file(), "utf8");
    appendFeedback(file(), input(), fixedClock());
    expect(readFileSync(file(), "utf8").startsWith(before)).toBe(true);
  });
  test("rejects invalid events", () => {
    fresh();
    expect(() => appendFeedback(file(), input({ loop: "outer" }), fixedClock())).toThrow(/invalid feedback/);
  });
  test("fast loop may not use global scope", () => {
    fresh();
    expect(() => appendFeedback(file(), input({ scope: "global" }), fixedClock())).toThrow(/fast loop/);
  });
  test("supersedes must reference an existing event", () => {
    fresh();
    expect(() => appendFeedback(file(), input({ supersedes: "F7" }), fixedClock())).toThrow(/F7/);
  });
  test("a reversal must supersede something", () => {
    fresh();
    expect(() => appendFeedback(file(), input({ kind: "reversal" }), fixedClock())).toThrow(/reversal/);
  });
});

describe("readFeedback", () => {
  test("missing file is an empty log", () => {
    fresh();
    expect(readFeedback(file())).toEqual([]);
  });
  test("a corrupt line throws with its line number", () => {
    fresh();
    writeFileSync(file(), "{bad\n");
    expect(() => readFeedback(file())).toThrow(/line 1/);
  });
});

describe("activeFeedback", () => {
  test("excludes superseded events", () => {
    fresh();
    appendFeedback(file(), input({ kind: "decision", summary: "Use interviews" }), fixedClock());
    appendFeedback(file(), input({ kind: "reversal", summary: "Use survey", supersedes: "F1" }), fixedClock());
    expect(activeFeedback(readFeedback(file())).map((e) => e.id)).toEqual(["F2"]);
  });
});

describe("review M3: appending after a missing trailing newline", () => {
  test("keeps the log parseable", () => {
    fresh();
    appendFeedback(file(), input(), fixedClock());
    writeFileSync(file(), readFileSync(file(), "utf8").trimEnd());
    appendFeedback(file(), input(), fixedClock());
    expect(readFeedback(file())).toHaveLength(2);
  });
});
