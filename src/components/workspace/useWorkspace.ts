// Server-state hook for the studio: one fetch over the authoritative workspace read model,
// polled only while a stage is ACTIVE. After a failed fetch it reconnects with backoff, and
// immediately when the browser comes back online. Never mutates; never starts a run.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, getWorkspace, StageApiError } from '@src/research/stage-client';
import type { WorkspaceResponse } from '@src/workflow/stage-http-contracts';
import { changeAnnouncement, pollIntervalMs, reconnectDelayMs, shouldPoll } from './view-model';

export interface WorkspaceState {
  data: WorkspaceResponse | null;
  error: string;
  pending: boolean;
  announcement: string;
  refresh: () => void;
  /** Failed fetches since the last success. 0 when connected. */
  failures: number;
  sample: number;
  /** Milliseconds until the next automatic attempt, when reconnecting. */
  retryInMs: number | null;
}

export function useWorkspace(session: RuntimeSession): WorkspaceState {
  const [data, setData] = useState<WorkspaceResponse | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  const [tick, setTick] = useState(0);
  const [sample, setSample] = useState(0);
  const [expired, setExpired] = useState(false);
  const [failures, setFailures] = useState(0);
  const previous = useRef<WorkspaceResponse | null>(null);
  const refresh = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    const request = new AbortController();
    setPending(true);
    getWorkspace(session, request.signal).then((next) => {
      if (request.signal.aborted) return;
      if (next.projectId !== session.projectId) {
        previous.current = null;
        setData(null);
        setError('The workflow service returned a different project.');
        setExpired(true);
        setPending(false);
        return;
      }
      const changed = changeAnnouncement(previous.current?.stages ?? null, next.stages);
      if (changed) setAnnouncement(changed);
      previous.current = next;
      setData(next);
      setError('');
      setSample((value) => value + 1);
      setExpired(false);
      setFailures(0);
      setPending(false);
    }, (failure: unknown) => {
      if (request.signal.aborted) return;
      if (failure instanceof StageApiError && (failure.status === 401 || failure.status === 403)) {
        setExpired(true);
        setData(null);
        previous.current = null;
      }
      setError(errorMessage(failure));
      setFailures((count) => count + 1);
      setPending(false);
    });
    return () => request.abort();
  }, [session, tick]);

  useEffect(() => {
    if (!data || !shouldPoll(data.stages) || error) return;
    const timer = window.setTimeout(refresh, pollIntervalMs);
    return () => window.clearTimeout(timer);
  }, [data, error, refresh]);

  // Reconnect after a failure: back off, and retry at once when the browser comes online.
  const retryInMs = error && !pending && !expired ? reconnectDelayMs(failures - 1) : null;
  useEffect(() => {
    if (retryInMs === null) return;
    const timer = window.setTimeout(refresh, retryInMs);
    window.addEventListener('online', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', refresh);
    };
  }, [retryInMs, failures, refresh]);

  return { data, error, pending, announcement, refresh, failures, retryInMs, sample };
}
