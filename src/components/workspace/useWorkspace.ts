// Server-state hook for the studio: one fetch over the authoritative workspace read model,
// polled only while a stage is ACTIVE. Never mutates; never starts a run.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, getWorkspace } from '@src/research/stage-client';
import type { WorkspaceResponse } from '@src/workflow/stage-http-contracts';
import { changeAnnouncement, pollIntervalMs, shouldPoll } from './view-model';

export interface WorkspaceState {
  data: WorkspaceResponse | null;
  error: string;
  pending: boolean;
  announcement: string;
  refresh: () => void;
}

export function useWorkspace(session: RuntimeSession): WorkspaceState {
  const [data, setData] = useState<WorkspaceResponse | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  const [tick, setTick] = useState(0);
  const previous = useRef<WorkspaceResponse | null>(null);
  const refresh = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    const request = new AbortController();
    setPending(true);
    getWorkspace(session, request.signal).then((next) => {
      if (request.signal.aborted) return;
      const changed = changeAnnouncement(previous.current?.stages ?? null, next.stages);
      if (changed) setAnnouncement(changed);
      previous.current = next;
      setData(next);
      setError('');
      setPending(false);
    }, (failure: unknown) => {
      if (request.signal.aborted) return;
      setError(errorMessage(failure));
      setPending(false);
    });
    return () => request.abort();
  }, [session, tick]);

  useEffect(() => {
    if (!data || !shouldPoll(data.stages) || error) return;
    const timer = window.setTimeout(refresh, pollIntervalMs);
    return () => window.clearTimeout(timer);
  }, [data, error, refresh]);

  return { data, error, pending, announcement, refresh };
}
