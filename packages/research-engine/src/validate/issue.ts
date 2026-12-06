export type Severity = "error" | "warning";

export interface Issue {
  readonly code: string;
  readonly message: string;
  readonly severity: Severity;
  readonly line?: number;
  readonly file?: string;
}

export const error = (code: string, message: string, line?: number): Issue =>
  line === undefined ? { code, message, severity: "error" } : { code, message, severity: "error", line };

export const warning = (code: string, message: string): Issue => ({ code, message, severity: "warning" });

export const withFile = (file: string) => (i: Issue): Issue => ({ ...i, file });
