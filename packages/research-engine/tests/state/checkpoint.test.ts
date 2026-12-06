import { afterEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resume, writeCheckpoint, CHECKPOINT_DIR } from "../../src/state/checkpoint";
import { fixedClock, makeProject } from "../fixture-dir";

let dir = "";
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));
const ARTIFACTS = ["context.json", "evidence.json", "brief.md"];

describe("writeCheckpoint", () => {
  test("writes a numbered checkpoint with artifact hashes", () => {
    dir = makeProject();
    const cp = writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    expect(cp.project).toBe("demo");
    expect(cp.artifacts).toHaveLength(3);
    expect(readdirSync(join(dir, CHECKPOINT_DIR))).toEqual(["0001-brief.json"]);
  });
  test("refuses artifacts outside the project directory", () => {
    dir = makeProject();
    expect(() => writeCheckpoint(dir, "brief", ["../etc/passwd"], fixedClock())).toThrow(/outside/);
  });
  test("refuses missing artifacts", () => {
    dir = makeProject();
    expect(() => writeCheckpoint(dir, "brief", ["nope.md"], fixedClock())).toThrow(/nope\.md/);
  });
});

describe("resume", () => {
  test("no checkpoints ⇒ start from the beginning", () => {
    dir = makeProject();
    expect(resume(dir)).toEqual({ status: "empty" });
  });
  test("returns the latest intact checkpoint", () => {
    dir = makeProject();
    writeCheckpoint(dir, "intake", ["context.json"], fixedClock());
    writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    const r = resume(dir);
    expect(r.status).toBe("ok");
    expect(r.status === "ok" && r.checkpoint.step).toBe("brief");
  });
  test("refuses a tampered checkpoint", () => {
    dir = makeProject();
    writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    const path = join(dir, CHECKPOINT_DIR, "0001-brief.json");
    const cp = JSON.parse(readFileSync(path, "utf8"));
    writeFileSync(path, JSON.stringify({ ...cp, step: "reviewed" }));
    expect(resume(dir).status).toBe("tampered");
  });
  test("refuses an unparseable checkpoint as tampered", () => {
    dir = makeProject();
    writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    writeFileSync(join(dir, CHECKPOINT_DIR, "0001-brief.json"), "{");
    expect(resume(dir).status).toBe("tampered");
  });
  test("reports artifacts changed since the checkpoint", () => {
    dir = makeProject();
    writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    writeFileSync(join(dir, "brief.md"), "changed");
    const r = resume(dir);
    expect(r.status).toBe("stale");
    expect(r.status === "stale" && r.changed).toEqual(["brief.md"]);
  });
});

describe("review M2: checkpoint hardening", () => {
  test("appending to a jsonl log after a checkpoint is not stale", () => {
    dir = makeProject();
    writeFileSync(join(dir, "feedback.jsonl"), '{"a":1}\n');
    writeCheckpoint(dir, "feedback", [...ARTIFACTS, "feedback.jsonl"], fixedClock());
    writeFileSync(join(dir, "feedback.jsonl"), '{"a":1}\n{"a":2}\n');
    expect(resume(dir).status).toBe("ok");
  });
  test("rewriting a jsonl log's existing prefix is stale", () => {
    dir = makeProject();
    writeFileSync(join(dir, "feedback.jsonl"), '{"a":1}\n');
    writeCheckpoint(dir, "feedback", [...ARTIFACTS, "feedback.jsonl"], fixedClock());
    writeFileSync(join(dir, "feedback.jsonl"), '{"a":9}\n{"a":2}\n');
    expect(resume(dir).status).toBe("stale");
  });
  test("a checkpoint pointing outside the project is refused", () => {
    dir = makeProject();
    const cp = writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    const forged = { ...cp, artifacts: [{ path: "../../etc/hosts", sha256: "a".repeat(64) }] };
    writeFileSync(join(dir, CHECKPOINT_DIR, "0002-brief.json"), JSON.stringify(forged));
    expect(resume(dir).status).toBe("tampered");
  });
  test("a checkpoint for another project is refused", () => {
    dir = makeProject();
    writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    writeFileSync(join(dir, "context.json"), readFileSync(join(dir, "context.json"), "utf8").replace('"demo"', '"other"'));
    expect(resume(dir).status).not.toBe("ok");
  });
  test("numbering continues after a gap", () => {
    dir = makeProject();
    writeCheckpoint(dir, "intake", ["context.json"], fixedClock());
    writeFileSync(join(dir, CHECKPOINT_DIR, "0005-brief.json"), "{}");
    writeCheckpoint(dir, "brief", ARTIFACTS, fixedClock());
    expect(readdirSync(join(dir, CHECKPOINT_DIR))).toContain("0006-brief.json");
  });
});
