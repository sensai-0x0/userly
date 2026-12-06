import { describe, expect, test } from "bun:test";
import { isAgentIdentity, assertHumanApprover } from "../../src/governance/identity";

describe("agent identities", () => {
  test.each(["agent:research-author", "subagent:x", "claude", "claude-opus", "hook:post", "Claude"])(
    "%s is an agent identity", (id) => expect(isAgentIdentity(id)).toBe(true));
  test.each(["human:alex", "human:reviewer-1"])("%s is not an agent identity", (id) =>
    expect(isAgentIdentity(id)).toBe(false));
  test("research-author and independent-reviewer names are agents", () => {
    expect(isAgentIdentity("research-author")).toBe(true);
    expect(isAgentIdentity("independent-reviewer")).toBe(true);
  });
});

describe("assertHumanApprover", () => {
  test("refuses agent approvers", () => {
    expect(() => assertHumanApprover("agent:research-author")).toThrow(/agent identity/);
  });
  test("refuses approvers without human: prefix", () => {
    expect(() => assertHumanApprover("alex")).toThrow(/human:/);
  });
  test("accepts a human approver", () => {
    expect(() => assertHumanApprover("human:alex")).not.toThrow();
  });
});
