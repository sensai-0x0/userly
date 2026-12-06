import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { Checkpoint, type CheckpointArtifact } from "../schemas/checkpoint";
import { systemClock, type Clock } from "../util/clock";

/**
 * Resumable checkpoints (CA-05). The hash detects corruption and accidental or naive edits.
 * It is NOT tamper-proof against an actor who can rewrite files and recompute hashes:
 * that needs a keyed MAC or a hash chain held outside the agent's write scope (M4).
 */
export const CHECKPOINT_DIR = ".checkpoints";
type Step = Checkpoint["step"];

export type ResumeResult =
  | { status: "empty" }
  | { status: "ok"; checkpoint: Checkpoint }
  | { status: "tampered"; file: string; reason: string }
  | { status: "stale"; checkpoint: Checkpoint; changed: string[] };

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const CHECKPOINT_FILE = /^(\d{4})-[a-z]+\.json$/;

function insideProject(dir: string, rel: string): string | undefined {
  const abs = resolve(dir, rel);
  const r = relative(resolve(dir), abs);
  return r === "" || r.startsWith("..") || isAbsolute(r) ? undefined : abs;
}

function safePath(dir: string, rel: string): string {
  const abs = insideProject(dir, rel);
  if (!abs) throw new Error(`artifact "${rel}" is outside the project`);
  if (!existsSync(abs)) throw new Error(`artifact "${rel}" does not exist`);
  return abs;
}

function fingerprint(abs: string, rel: string): CheckpointArtifact {
  const data = readFileSync(abs);
  return rel.endsWith(".jsonl")
    ? { path: rel, sha256: sha256(data), bytes: data.length }
    : { path: rel, sha256: sha256(data) };
}

const contentHash = (cp: Omit<Checkpoint, "hash">) =>
  sha256(JSON.stringify({ project: cp.project, step: cp.step, created_at: cp.created_at, artifacts: cp.artifacts }));

function projectSlug(dir: string): string {
  const ctx = JSON.parse(readFileSync(join(dir, "context.json"), "utf8")) as { project?: unknown };
  if (typeof ctx.project !== "string") throw new Error("context.json has no project");
  return ctx.project;
}

function listCheckpoints(dir: string): string[] {
  const cpDir = join(dir, CHECKPOINT_DIR);
  if (!existsSync(cpDir)) return [];
  return readdirSync(cpDir).filter((f) => CHECKPOINT_FILE.test(f)).sort();
}

const nextSeq = (files: readonly string[]) =>
  String(files.reduce((max, f) => Math.max(max, Number(CHECKPOINT_FILE.exec(f)?.[1] ?? 0)), 0) + 1).padStart(4, "0");

/** Hashes the named artifacts and writes the next numbered checkpoint. */
export function writeCheckpoint(dir: string, step: Step, artifacts: readonly string[], clock: Clock = systemClock): Checkpoint {
  const entries = artifacts.map((p) => fingerprint(safePath(dir, p), p));
  const body = { project: projectSlug(dir), step, created_at: clock().toISOString(), artifacts: entries };
  const cp = Checkpoint.parse({ ...body, hash: contentHash(body) });
  mkdirSync(join(dir, CHECKPOINT_DIR), { recursive: true });
  const file = `${nextSeq(listCheckpoints(dir))}-${step}.json`;
  writeFileSync(join(dir, CHECKPOINT_DIR, file), `${JSON.stringify(cp, null, 2)}\n`, { flag: "wx" });
  return cp;
}

function loadIntact(path: string): Checkpoint | undefined {
  try {
    const r = Checkpoint.safeParse(JSON.parse(readFileSync(path, "utf8")));
    return r.success && contentHash(r.data) === r.data.hash ? r.data : undefined;
  } catch {
    return undefined;
  }
}

function artifactUnchanged(dir: string, a: CheckpointArtifact): boolean {
  const abs = insideProject(dir, a.path);
  if (!abs || !existsSync(abs)) return false;
  const data = readFileSync(abs);
  const slice = a.bytes === undefined ? data : data.subarray(0, a.bytes);
  return (a.bytes === undefined || data.length >= a.bytes) && sha256(slice) === a.sha256;
}

function currentProject(dir: string): string | undefined {
  try {
    return projectSlug(dir);
  } catch {
    return undefined;
  }
}

/** Resumes from the latest checkpoint; refuses corrupt, foreign or stale state rather than guessing. */
export function resume(dir: string): ResumeResult {
  const latest = listCheckpoints(dir).at(-1);
  if (!latest) return { status: "empty" };
  const cp = loadIntact(join(dir, CHECKPOINT_DIR, latest));
  if (!cp) return { status: "tampered", file: latest, reason: "hash or schema mismatch" };
  if (cp.artifacts.some((a) => !insideProject(dir, a.path))) {
    return { status: "tampered", file: latest, reason: "artifact path outside the project" };
  }
  if (cp.project !== currentProject(dir)) {
    return { status: "tampered", file: latest, reason: "checkpoint belongs to a different project" };
  }
  const changed = cp.artifacts.filter((a) => !artifactUnchanged(dir, a)).map((a) => a.path);
  return changed.length > 0 ? { status: "stale", checkpoint: cp, changed } : { status: "ok", checkpoint: cp };
}
