import { useEffect, useState } from 'react';
import { manifest } from 'virtual:research-plan';
import { loadGroup, projectFiles } from 'virtual:research-plan-files';
import { planFileLink } from '@src/planning';
import { downloadText } from '@src/research/drafts';

const categories = [
  ['.claude/agents/', 'Claude agents'],
  ['.claude/commands/', 'Claude commands'],
  ['.claude/skills/', 'Claude procedures'],
  ['.agents/skills/', 'Codex skills'],
  ['.agents/rules/', 'Shared rules'],
  ['.codex/', 'Codex examples'],
  ['.claude/', 'Claude examples'],
  ['evals/cases/', 'Evaluation cases'],
  ['evals/', 'Evaluation resources'],
  ['scripts/', 'Validation scripts'],
  ['spec/files/', 'Implementation specifications'],
] as const;

const contracts = new Map(manifest.entries.map((entry) => [entry.path, entry]));

function fileCategory(path: string) {
  return categories.find(([prefix]) => path.startsWith(prefix))?.[1] ?? 'Planning files';
}

function decodePath(route: string | undefined) {
  try {
    return route ? decodeURIComponent(route) : '';
  } catch {
    return '';
  }
}

export function PlanFiles({ route }: { route?: string }) {
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const activePath = decodePath(route);
  const selected = projectFiles.find((file) => file.path === activePath);
  const contract = selected && contracts.get(selected.path);
  const [fileResult, setFileResult] = useState<{ path: string; content?: string }>();
  const currentFile = fileResult?.path === activePath ? fileResult : undefined;
  useEffect(() => {
    if (!selected) return;
    let active = true;
    loadGroup[selected.group]().then(
      ({ default: files }) => {
        if (active) setFileResult({ path: selected.path, content: files[selected.path] });
      },
      () => {
        if (active) setFileResult({ path: selected.path });
      },
    );
    return () => { active = false; };
  }, [selected]);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = projectFiles.filter((file) => {
    if (category && fileCategory(file.path) !== category) return false;
    const entry = contracts.get(file.path);
    const text = `${file.path} ${entry?.id ?? ''} ${entry?.description ?? ''}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });

  return (
    <section className="work-card" aria-labelledby="project-files-heading">
      <div className="work-heading"><div>
        <h2 id="project-files-heading">Complete project files</h2>
        <p>Inspect the dual-harness source, archived examples, and active specification details.</p>
      </div></div>
      <div className="work-content contract-layout">
        <div>
          <label className="work-field">File group
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All groups</option>
              {categories.map(([, label]) => <option key={label}>{label}</option>)}
              <option>Planning files</option>
            </select>
          </label>
          <label className="search contract-search plan-file-search">Filter files
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <p role="status">{matches.length} {matches.length === 1 ? 'file' : 'files'}</p>
          {matches.length > 0 && (
            <ul className="contract-results">
              {matches.map((file) => <li key={file.path}>
                <a href={planFileLink(file.path)} aria-current={file.path === activePath ? 'location' : undefined}>
                  <code>{file.path}</code>
                </a>
              </li>)}
            </ul>
          )}
        </div>
        {selected ? (
          <article className="work-note contract-details" aria-labelledby="selected-plan-file">
            <h3 id="selected-plan-file"><code>{selected.path}</code></h3>
            <p>{fileCategory(selected.path)} · {selected.inherited ? 'v0.4 complete project' : 'Workspace addition'}</p>
            {contract && <dl>
              <dt>Contract</dt><dd><a href={`#settings/plan/contracts/${contract.id}`}>{contract.id}</a></dd>
              <dt>Purpose</dt><dd>{contract.description}</dd>
              {contract.target_path && <><dt>Target</dt><dd><code>{contract.target_path}</code></dd></>}
              <dt>Acceptance</dt><dd>{contract.acceptance}</dd>
            </dl>}
            {currentFile?.content !== undefined ? (
              <>
                <pre className="text-preview">{currentFile.content}</pre>
                <button onClick={() => downloadText(selected.path.split('/').at(-1) ?? 'plan.txt', currentFile.content ?? '')}>Download file</button>
              </>
            ) : currentFile ? <p role="alert">Could not load the file content.</p> : <p>Loading file content…</p>}
          </article>
        ) : <p className="work-note">{route ? 'File not found in the plan.' : 'Select a file to read its details.'}</p>}
      </div>
    </section>
  );
}
