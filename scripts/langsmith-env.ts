// Narrow an env file to the settings that decide LangSmith trace export, so a file written for
// another app (with its own model mode, budget or provider keys) can still be checked. The model
// mode is forced to the credential-free mock; no provider key is kept.
const traceSettings = /^(LANGSMITH_[A-Z_]+|USERLY_TRACE_EXPORT_APPROVED)$/;

export function tracingOnlyEnvironment(env: Readonly<Record<string, string | undefined>>): Record<string, string> {
  const kept = Object.entries(env).filter((entry): entry is [string, string] => traceSettings.test(entry[0]) && entry[1] !== undefined);
  return { LLM_MODE: 'mock', APP_ENV: 'development', ...Object.fromEntries(kept) };
}
