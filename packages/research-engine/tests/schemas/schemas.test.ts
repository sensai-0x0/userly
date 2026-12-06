import { describe, expect, test } from "bun:test";
import { ResearchContextDraft, ResearchContext } from "../../src/schemas/context";
import { EvidenceItem } from "../../src/schemas/evidence";
import { ReviewRecord } from "../../src/schemas/review";
import { FeedbackEvent } from "../../src/schemas/feedback";
import { Checkpoint } from "../../src/schemas/checkpoint";

const fullContext = {
  project: "sentinel-cyber",
  product: "Security event analysis pipeline",
  decision: "Which analyst workflow to build first",
  research_questions: ["How do analysts triage incidents today?"],
  audience: ["SOC analysts"],
  research_type: "discovery",
  constraints: ["4 weeks"],
  privacy_posture: "No production logs; synthetic data only",
};

describe("ResearchContext", () => {
  test("accepts a complete context", () => {
    expect(ResearchContext.safeParse(fullContext).success).toBe(true);
  });
  test("draft accepts a partial context", () => {
    expect(ResearchContextDraft.safeParse({ project: "x", product: "y" }).success).toBe(true);
  });
  test("rejects unknown fields (closed object)", () => {
    expect(ResearchContext.safeParse({ ...fullContext, invented: 1 }).success).toBe(false);
  });
  test("rejects an unknown research type", () => {
    expect(ResearchContext.safeParse({ ...fullContext, research_type: "vibes" }).success).toBe(false);
  });
  test("rejects a project slug with path traversal", () => {
    expect(ResearchContext.safeParse({ ...fullContext, project: "../etc" }).success).toBe(false);
  });
});

describe("EvidenceItem", () => {
  const ok = { id: "E1", source: "doc:README.md", kind: "doc", summary: "s", confidence: "high" };
  test("accepts a typed source pointer", () => {
    expect(EvidenceItem.safeParse(ok).success).toBe(true);
  });
  test("rejects a malformed id", () => {
    expect(EvidenceItem.safeParse({ ...ok, id: "evidence-1" }).success).toBe(false);
  });
  test("rejects a source without kind prefix", () => {
    expect(EvidenceItem.safeParse({ ...ok, source: "README.md" }).success).toBe(false);
  });
});

describe("ReviewRecord", () => {
  test("accepts a review with findings", () => {
    const r = {
      artifact: "brief.md", author: "research-author", reviewer: "independent-reviewer",
      verdict: "approve", findings: [], reviewed_at: "2026-12-04T00:00:00.000Z",
    };
    expect(ReviewRecord.safeParse(r).success).toBe(true);
  });
});

describe("FeedbackEvent", () => {
  const ev = {
    id: "F1", loop: "fast", kind: "correction", scope: "project:sentinel-cyber",
    summary: "Audience is tier-1 analysts, not managers",
    provenance: { actor: "human:user", evidence: ["human:intake-answer"] },
    at: "2026-12-04T00:00:00.000Z",
  };
  test("accepts a fast-loop correction", () => {
    expect(FeedbackEvent.safeParse(ev).success).toBe(true);
  });
  test("rejects an unknown loop name", () => {
    expect(FeedbackEvent.safeParse({ ...ev, loop: "outer" }).success).toBe(false);
  });
  test("requires at least one evidence pointer", () => {
    expect(FeedbackEvent.safeParse({ ...ev, provenance: { actor: "human:user", evidence: [] } }).success).toBe(false);
  });
});

describe("Checkpoint", () => {
  test("accepts a checkpoint with artifact hashes", () => {
    const c = {
      project: "butler", step: "brief", created_at: "2026-12-04T00:00:00.000Z",
      artifacts: [{ path: "brief.md", sha256: "a".repeat(64) }], hash: "b".repeat(64),
    };
    expect(Checkpoint.safeParse(c).success).toBe(true);
  });
});
