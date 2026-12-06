// Structured JSON logging. Redaction is defence in depth: code must not log secrets or
// participant data in the first place.
import pino, { type Logger } from 'pino';

export const redactPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  '*.authorization',
  '*.apiKey',
  '*.api_key',
  '*.token',
  '*.secret',
  '*.email',
  '*.content',
  '*.password',
];

export function createLogger(level: string): Logger {
  return pino({
    level,
    base: { service: 'sensai-research-api' },
    redact: { paths: redactPaths, censor: '[redacted]' },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

export type { Logger };
