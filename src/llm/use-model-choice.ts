import { useCallback, useEffect, useState } from 'react';
import { llmCatalog } from './catalog-data.ts';
import { modelChoiceEvent, principalKey, readModelChoice, writeModelChoice, type ModelChoice } from './preference.ts';

function current(principal: string): ModelChoice {
  try {
    return readModelChoice(window.localStorage, llmCatalog, principal);
  } catch {
    return 'default';
  }
}

/** Live model choice for one principal. A change here updates every mounted picker. */
export function useModelChoice(principal: string | null) {
  const key = principalKey(principal);
  const [choice, setChoice] = useState<ModelChoice>(() => (typeof window === 'undefined' ? 'default' : current(key)));

  useEffect(() => {
    setChoice(current(key));
    const sync = () => setChoice(current(key));
    window.addEventListener('storage', sync);
    window.addEventListener(modelChoiceEvent, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(modelChoiceEvent, sync);
    };
  }, [key]);

  const save = useCallback((next: ModelChoice) => {
    try {
      writeModelChoice(window.localStorage, llmCatalog, key, next);
      setChoice(next);
      window.dispatchEvent(new Event(modelChoiceEvent));
    } catch {
      // Storage can be unavailable (private mode or quota). The choice still applies to
      // this render, and the next command will show the server's availability error.
      setChoice(next);
    }
  }, [key]);

  return { choice, setChoice: save };
}
