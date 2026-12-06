// Port to the workflow server, the single owner of projects, phases, findings, reviews and
// principals (ADR 0004). This service never stores those records; it asks the workflow server
// with the caller's own bearer token so scope and role are enforced in one place.

export const roles = ['author', 'reviewer', 'operator'] as const;
export type Role = (typeof roles)[number];

export interface Session {
  readonly id: string;
  readonly role: Role;
  readonly projects: '*' | readonly string[];
}

export interface WorkflowPhase {
  readonly phase: string;
  readonly label: string;
  readonly state: string;
  readonly status: string;
  readonly stale: boolean;
}

export interface WorkflowProject {
  readonly id: string;
  readonly name: string;
  readonly mode: 'fixture' | 'research';
  readonly revision: number;
  readonly phases: readonly WorkflowPhase[];
}

export interface WorkflowFinding {
  readonly id: string;
  readonly observation: string;
  readonly interpretation: string;
  readonly confidence: 'low' | 'medium' | 'high';
  readonly evidenceRefs: readonly string[];
  readonly artifactId: string;
  readonly artifactDigest: string;
  readonly artifactRevision: number;
  readonly author: string;
  readonly status: 'draft' | 'approved' | 'blocked';
}

export interface WorkflowFindings {
  readonly revision: number;
  readonly items: readonly WorkflowFinding[];
}

export interface JournalEntry {
  readonly revision: number;
  readonly phase: string;
  readonly action: string;
  readonly actor: string;
  readonly at: string;
}

export interface CommandResult {
  readonly project: WorkflowProject;
  readonly entry: JournalEntry;
  readonly replayed: boolean;
}

export interface ProjectInput {
  readonly id: string;
  readonly name: string;
  readonly mode: 'fixture' | 'research';
}

export interface WorkflowGateway {
  /** Resolve a bearer token; null when the workflow server does not recognise it. */
  session(token: string): Promise<Session | null>;
  createProject(token: string, input: ProjectInput): Promise<WorkflowProject>;
  getProject(token: string, projectId: string): Promise<WorkflowProject>;
  /** Forward one command to the workflow runner and gate. The workflow server journals it. */
  submitCommand(token: string, projectId: string, command: unknown): Promise<CommandResult>;
  listFindings(token: string, projectId: string): Promise<WorkflowFindings>;
  healthy(): Promise<boolean>;
}
