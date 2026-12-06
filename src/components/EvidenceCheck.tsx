import { useState, type FormEvent } from 'react';
import { validateBrief } from 'sensai-uiux/src/validate/brief';
import { validateEvidence } from 'sensai-uiux/src/validate/evidence';
import type { Issue } from 'sensai-uiux/src/validate/issue';

export function EvidenceCheck() {
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [message, setMessage] = useState('');

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const brief = data.get('brief');
    const evidence = data.get('evidence');
    setIssues(null);
    if (!(brief instanceof File) || !(evidence instanceof File) || !brief.size || !evidence.size) {
      setMessage('Choose both the brief and the evidence register.');
      return;
    }
    if (brief.size > 1_000_000 || evidence.size > 1_000_000) {
      setMessage('Choose documents under 1 MB each.');
      return;
    }
    try {
      const text = await brief.text();
      const register: unknown = JSON.parse(await evidence.text());
      const checked = [...validateBrief(text), ...validateEvidence(text, register)];
      setIssues(checked);
      setMessage(checked.some((issue) => issue.severity === 'error')
        ? 'The brief has validation errors.'
        : 'Structural and citation checks passed. Independent review is pending.');
    } catch {
      setMessage('The evidence register could not be read as JSON.');
    }
  }

  return (
    <section className="work-card" aria-labelledby="validation-heading">
      <div className="work-heading"><div>
        <h2 id="validation-heading">Check a brief and its citations</h2>
        <p>Use a de-identified evidence register. Files are checked in this tab and discarded when you leave.</p>
      </div></div>
      <form className="work-form" onSubmit={validate}>
        <div className="fields">
          <label>Brief Markdown<input type="file" name="brief" accept=".md,text/markdown,text/plain" onChange={() => { setIssues(null); setMessage(''); }} /></label>
          <label>Evidence JSON<input type="file" name="evidence" accept=".json,application/json" onChange={() => { setIssues(null); setMessage(''); }} /></label>
        </div>
        <div className="work-actions"><button className="work-primary">Validate locally</button></div>
      </form>
      {message && <p className="work-note" role="status">{message}</p>}
      {issues && issues.length > 0 && <ul className="work-content data-list">{issues.map((issue, index) => (
        <li key={`${issue.code}-${index}`}><strong><code>{issue.code}</code>{issue.line ? ` · Line ${issue.line}` : ''}</strong><span>{issue.message}</span></li>
      ))}</ul>}
    </section>
  );
}
