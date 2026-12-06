/** Names of this plugin's own agents; they are never valid approvers. */
const PLUGIN_AGENTS = new Set(["research-author", "independent-reviewer"]);
const AGENT_PATTERN = /^(agent:|subagent:|hook:|claude)/i;

export function isAgentIdentity(identity: string): boolean {
  const id = identity.trim();
  return AGENT_PATTERN.test(id) || PLUGIN_AGENTS.has(id.toLowerCase());
}

/** Throws unless `identity` is an explicit human (`human:<name>`), per invariant 4. */
export function assertHumanApprover(identity: string): void {
  if (isAgentIdentity(identity)) {
    throw new Error(`approval refused: "${identity}" is an agent identity`);
  }
  if (!/^human:\S+$/.test(identity.trim())) {
    throw new Error(`approval refused: approver must be "human:<name>", got "${identity}"`);
  }
}
