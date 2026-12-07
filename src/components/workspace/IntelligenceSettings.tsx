import { useEffect, useState } from 'react';
import type { RuntimeSession } from '@src/research/runtime-client';
import { enabledLlmMode, getLlmCapabilities, getLlmUsage, type LlmCapabilities, type LlmUsage } from '@src/research/llm-client';
import { errorMessage } from '@src/research/stage-client';

export function useLlmCapabilities(session: RuntimeSession) {
  const [capabilities, setCapabilities] = useState<LlmCapabilities | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    setPending(true);
    void getLlmCapabilities(session, request.signal).then(
      (next) => {
        if (request.signal.aborted) return;
        setCapabilities(next);
        setError('');
        setPending(false);
      },
      (failure: unknown) => {
        if (request.signal.aborted) return;
        setCapabilities(null);
        setError(errorMessage(failure));
        setPending(false);
      },
    );
    return () => request.abort();
  }, [session, attempt]);

  return { capabilities, error, pending, refresh: () => setAttempt((value) => value + 1) };
}

const currency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 6 });

export function IntelligenceSettings({ session }: { session: RuntimeSession }) {
  const { capabilities, error, pending, refresh } = useLlmCapabilities(session);
  const [open, setOpen] = useState(false);
  const [usage, setUsage] = useState<LlmUsage | null>(null);
  const [usageError, setUsageError] = useState('');
  const enabled = enabledLlmMode(capabilities, session);

  useEffect(() => {
    setUsage(null);
    setUsageError('');
    if (!open || !enabled || pending) return;
    const request = new AbortController();
    void getLlmUsage(session, request.signal).then(
      (value) => { if (!request.signal.aborted) setUsage(value); },
      (failure: unknown) => { if (!request.signal.aborted) setUsageError(errorMessage(failure)); },
    );
    return () => request.abort();
  }, [session, enabled, open, pending]);

  return (
    <details className="work-details studio-more" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Intelligence connection</summary>
      <div className="work-content">
        {pending ? <p role="status">Checking intelligence capabilities…</p> : error ? <p role="status">{error}</p> :
          enabled && capabilities ? (
            <>
              <p>{capabilities.mode === 'mock' ? 'Synthetic intelligence fixture' : 'Live intelligence connection'}</p>
              <dl className="studio-facts">
                <div><dt>Run activity stream</dt><dd>{capabilities.streaming ? 'Available' : 'Unavailable'}</dd></div>
                <div><dt>Queued instructions</dt><dd>{capabilities.queuedInstructions ? 'Available' : 'Unavailable'}</dd></div>
              </dl>
              {usage && <dl className="studio-facts">
                <div><dt>Usage window</dt><dd><time dateTime={usage.windowStart}>{new Date(usage.windowStart).toLocaleString()}</time>
                  {' to '}<time dateTime={usage.windowEnd}>{new Date(usage.windowEnd).toLocaleString()}</time></dd></div>
                <div><dt>Billed</dt><dd>{currency.format(usage.billedUsdMicros / 1_000_000)}</dd></div>
                <div><dt>Reserved</dt><dd>{currency.format(usage.reservedUsdMicros / 1_000_000)}</dd></div>
                <div><dt>Attempts with unknown usage</dt><dd>{usage.unknownAttempts}</dd></div>
              </dl>}
              {usageError && <p className="work-note">Usage unavailable. {usageError}</p>}
            </>
          ) : <p>{capabilities?.mode === 'disabled'
            ? 'Intelligence is disabled by the workflow service.'
            : 'Intelligence capabilities are unavailable for this connection. Documentation uses the generation mode reported by its stage.'}</p>}
        <button type="button" className="studio-link" onClick={refresh} disabled={pending}>Check again</button>
      </div>
    </details>
  );
}
