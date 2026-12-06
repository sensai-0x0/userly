import { useEffect, useMemo, useRef, useState } from 'react';
import { searchEntries, searchMatches } from '@src/navigation';
import { phases } from '@src/planning';
import type { ProjectProgress } from '@src/research/progress';
import { draftTypes, type Workspace } from '@src/research/workspace';
import { lifecycleSteps } from '@src/research/lifecycle-map';
import { Icon } from './ui/Icon';

// The pure lifecycle map keeps the workflow phase machine out of the main bundle.
const studioStages = lifecycleSteps.map((step) => ({ id: step.studioStage, label: step.label + ' documentation' }));

/** Unified search: pages, project steps, saved drafts, studio stages and phase guides. */
export function WorkspaceSearch({ open, onClose, state, progress }: {
  open: boolean; onClose: () => void; state: Workspace; progress: ProjectProgress;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (open) {
      setQuery('');
      if (!dialog.current?.open) dialog.current?.showModal();
      input.current?.focus();
    } else if (dialog.current?.open) {
      dialog.current.close();
    }
  }, [open]);

  const entries = useMemo(() => searchEntries({
    progress,
    drafts: [...new Set(state.drafts.map((draft) => draft.kind))].map((kind) => ({ kind, title: draftTypes[kind].title })),
    studioStages,
    phases,
  }), [progress, state.drafts]);
  const results = searchMatches(entries, query);
  const summary = query.trim() ? `${results.length} ${results.length === 1 ? 'result' : 'results'} found` : 'Showing all pages';

  return (
    <dialog ref={dialog} className="switch-dialog" aria-labelledby="switch-heading" onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div className="switch-heading">
        <h2 id="switch-heading">Search</h2>
        <button type="button" className="icon-action" aria-label="Close search" onClick={onClose}><Icon name="close" /></button>
      </div>
      <label className="switch-input">
        <Icon name="search" /><span className="sr-only">Search Userly</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Pages, steps, drafts and guides…" ref={input}
          onKeyDown={(event) => {
            // A search field's first Escape only clears it natively; close the dialog in one press.
            if (event.key === 'Escape') { event.preventDefault(); onClose(); }
          }} />
      </label>
      <p className="sr-only" aria-live="polite">{summary}</p>
      {results.length ? <ul>{results.map(({ href, label, icon, kind }) => (
        <li key={kind + href + label}>
          <a href={href} onClick={onClose}>
            <Icon name={icon} size={18} /><span>{label}</span><small>{kind}</small><Icon name="chevron" size={15} />
          </a>
        </li>
      ))}</ul> : <p className="switch-empty">Nothing matches your search. Try a page name, a step or a draft type.</p>}
    </dialog>
  );
}
