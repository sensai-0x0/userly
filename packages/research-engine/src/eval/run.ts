import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Clock } from "../util/clock";
import { citedIds } from "../validate/citations";
import { runBadCase, type BadResult } from "./bad";
import { runGoldenSteps, type StepResult } from "./golden";
import { readJsonFile, withWorkspace } from "./workspace";

export interface FixtureResult {
  readonly name: string;
  readonly version: number;
  readonly golden: { readonly ok: boolean; readonly steps: readonly StepResult[] };
  readonly bad: BadResult;
  readonly citations: { readonly total: number; readonly resolved: number; readonly error?: string };
}

export interface Gate { readonly name: string; readonly pass: boolean; readonly value: string }

export interface EvalCard {
  readonly created_at: string;
  readonly fixtures: readonly FixtureResult[];
  readonly metrics: { readonly fixtures_pass: number; readonly bad_rejected: number; readonly citation_validity: number };
  readonly gates: readonly Gate[];
}

function citationStats(fixtureDir: string): FixtureResult["citations"] {
  try {
    const ids = new Set(readJsonFile<Array<{ id: string }>>(join(fixtureDir, "evidence.json")).map((e) => e.id));
    const cited = citedIds(readFileSync(join(fixtureDir, "brief.md"), "utf8"));
    return { total: cited.length, resolved: cited.filter((c) => ids.has(c)).length };
  } catch (e) {
    return { total: 0, resolved: 0, error: (e as Error).message };
  }
}

export function runFixture(fixtureDir: string, clock: Clock): FixtureResult {
  const meta = existsSync(join(fixtureDir, "fixture.json"))
    ? readJsonFile<{ name?: string; version?: number }>(join(fixtureDir, "fixture.json"))
    : {};
  const steps = withWorkspace(fixtureDir, (work) => runGoldenSteps(work, clock));
  const bad = withWorkspace(fixtureDir, (work) => runBadCase(work, fixtureDir));
  return {
    name: meta.name ?? basename(fixtureDir),
    version: meta.version ?? 0,
    golden: { ok: steps.every((s) => s.ok), steps },
    bad,
    citations: citationStats(fixtureDir),
  };
}

export function runAll(fixturesRoot: string, clock: Clock): EvalCard {
  const dirs = existsSync(fixturesRoot)
    ? readdirSync(fixturesRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
    : [];
  const fixtures = dirs.map((d) => runFixture(join(fixturesRoot, d), clock));
  const n = fixtures.length;
  const passed = fixtures.filter((f) => f.golden.ok).length;
  const rejected = fixtures.filter((f) => f.bad.rejected).length;
  const total = fixtures.reduce((s, f) => s + f.citations.total, 0);
  const resolved = fixtures.reduce((s, f) => s + f.citations.resolved, 0);
  const unreadable = fixtures.some((f) => f.citations.error !== undefined);
  const validity = total === 0 || unreadable ? 0 : resolved / total;
  return {
    created_at: clock().toISOString(),
    fixtures,
    metrics: { fixtures_pass: passed, bad_rejected: rejected, citation_validity: validity },
    gates: [
      { name: "golden fixtures pass end to end", pass: n > 0 && passed === n, value: `${passed}/${n}` },
      { name: "seeded bad cases rejected", pass: n > 0 && rejected === n, value: `${rejected}/${n}` },
      { name: "citation validity 100%", pass: validity === 1, value: `${(validity * 100).toFixed(1)}%` },
    ],
  };
}

export const gatesPass = (card: EvalCard): boolean => card.gates.every((g) => g.pass);
