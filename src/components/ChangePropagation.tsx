import { useId, useMemo, useState } from 'react';
import { artifactKinds, type ArtifactKind } from '@src/workflow/artifacts';
import { artifactProfiles, toolLabels } from '@src/workflow/corpus';
import { phases, producerOf, workflow } from '@src/workflow/machine';
import { ancestorsOf, planPropagation, suggestedBacktrack, type PropagationPlan } from '@src/workflow/propagation';
import {
  parseStyle, presentationStyles, renderPlan, renderPlanMarkdown, type PresentationStyle, type RenderedPlan,
} from '@src/workflow/presentation';
import { downloadText } from '@src/research/drafts';

const styleKey = 'userly.presentation-style.v1';
const styleCopy: Record<PresentationStyle, { label: string; detail: string }> = {
  human: { label: 'Human', detail: 'Plain-language steps for people' },
  agent: { label: 'Agent', detail: 'Compact plan that ends with prompts' },
};

function readStyle(): PresentationStyle {
  try { return parseStyle(localStorage.getItem(styleKey)); } catch { return 'human'; }
}

function storeStyle(style: PresentationStyle): void {
  try { localStorage.setItem(styleKey, style); } catch { /* Storage is optional; the toggle still works for this visit. */ }
}

type Outcome = { plan: PropagationPlan; error?: undefined } | { plan?: undefined; error: string };

function buildPlan(origin: ArtifactKind, backTo: readonly ArtifactKind[], summary: string): Outcome | null {
  if (!summary.trim()) return null;
  try {
    return { plan: planPropagation({ origin, backTo: [...backTo], summary }) };
  } catch (error) {
    return { error: error instanceof Error && !('issues' in error) ? error.message : 'Describe the change in 1,200 characters or fewer.' };
  }
}

export function ChangePropagation({ onNotice }: { onNotice: (text: string, error?: boolean) => void }) {
  const [origin, setOrigin] = useState<ArtifactKind>('usability_readout');
  const [backTo, setBackTo] = useState<readonly ArtifactKind[]>([]);
  const [summary, setSummary] = useState('');
  const [style, setStyle] = useState<PresentationStyle>(readStyle);
  const outcome = useMemo(() => buildPlan(origin, backTo, summary), [origin, backTo, summary]);
  const rendered = outcome?.plan && renderPlan(outcome.plan, style);

  function chooseStyle(next: PresentationStyle) {
    setStyle(next);
    storeStyle(next);
  }

  return (
    <>
      <section className="work-card" aria-labelledby="change-heading">
        <div className="work-heading">
          <div><h2 id="change-heading">Describe the change</h2><p>Choose where the change was found and how far back it reaches. Userly plans only the work it affects.</p></div>
          <StyleToggle value={style} onChange={chooseStyle} />
        </div>
        <div className="work-form fields form-fields">
          <label>Where the change was found<select value={origin} onChange={(event) => {
            const next = artifactKinds.find((kind) => kind === event.target.value);
            if (next) { setOrigin(next); setBackTo([]); }
          }}>{phases.map((phase) => {
            const kinds = artifactKinds.filter((kind) => producerOf(kind) === phase);
            return kinds.length ? <optgroup key={phase} label={workflow[phase].label}>
              {kinds.map((kind) => <option key={kind} value={kind}>{capitalise(artifactProfiles[kind].label)}</option>)}
            </optgroup> : null;
          })}</select></label>
          <label className="wide">What changed<textarea rows={3} maxLength={1200} value={summary}
            placeholder="For example: Participants could not find the export button on mobile."
            onChange={(event) => setSummary(event.target.value)} /></label>
          <BacktrackChoices origin={origin} selected={backTo} onChange={setBackTo} />
        </div>
        {outcome?.error && <p className="work-error" role="alert">{outcome.error}</p>}
      </section>
      {!outcome && <p className="work-note">Describe the change to see the affected work, documents and estimated savings.</p>}
      {outcome?.plan && rendered && (
        <PlanView plan={outcome.plan} rendered={rendered} style={style} onNotice={onNotice} />
      )}
    </>
  );
}

function StyleToggle({ value, onChange }: { value: PresentationStyle; onChange: (style: PresentationStyle) => void }) {
  const name = useId();
  return (
    <fieldset className="style-toggle">
      <legend className="sr-only">Presentation style</legend>
      {presentationStyles.map((style) => (
        <label key={style} title={styleCopy[style].detail}>
          <input type="radio" name={name} value={style} checked={value === style} onChange={() => onChange(style)} />
          <span>{styleCopy[style].label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function BacktrackChoices({ origin, selected, onChange }: {
  origin: ArtifactKind; selected: readonly ArtifactKind[]; onChange: (next: readonly ArtifactKind[]) => void;
}) {
  const ancestors = ancestorsOf(origin);
  const direct = new Set(suggestedBacktrack(origin));
  const candidates = artifactKinds.filter((kind) => ancestors.has(kind));
  if (!candidates.length) return <p className="work-note wide">Nothing comes before this item, so the change only moves forward.</p>;
  return (
    <fieldset className="wide backtrack-choices">
      <legend>Reach back to earlier work <span>(optional)</span></legend>
      {candidates.map((kind) => (
        <label key={kind} className="check">
          <input type="checkbox" checked={selected.includes(kind)} onChange={(event) => onChange(event.target.checked
            ? [...selected, kind] : selected.filter((item) => item !== kind))} />
          {capitalise(artifactProfiles[kind].label)}
          {direct.has(kind) && <small>Direct input</small>}
        </label>
      ))}
    </fieldset>
  );
}

function PlanView({ plan, rendered, style, onNotice }: {
  plan: PropagationPlan; rendered: RenderedPlan; style: PresentationStyle; onNotice: (text: string, error?: boolean) => void;
}) {
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotice(what + ' copied.');
    } catch {
      onNotice('The browser blocked clipboard access. Use Download Markdown instead.', true);
    }
  }
  return (
    <section className="work-card propagation-plan" aria-labelledby="plan-heading" data-style={style}>
      <div className="work-heading">
        <div><h2 id="plan-heading">{rendered.title}</h2><p>{rendered.overview}</p></div>
        <span className="work-badge">≈{plan.tokens.savedPercent}% fewer tokens (estimate)</span>
      </div>
      <div className="work-content">
        <ol className="tool-sequence" aria-label="Tool sequence">
          {plan.steps.map((step, index) => (
            <li key={step.kind} data-direction={step.direction} data-switch={index > 0 && plan.steps[index - 1].tool !== step.tool}>
              <strong>{toolLabels[step.tool]}</strong><span>{step.direction === 'backward' ? '↩ ' : ''}{artifactProfiles[step.kind].label}</span>
            </li>
          ))}
        </ol>
        {rendered.sections.filter((section) => section.lines.length).map((section) => (
          <div key={section.heading} className="plan-section">
            <h3>{section.heading}</h3>
            {style === 'agent'
              ? <pre className="text-preview" tabIndex={0}>{section.lines.join('\n')}</pre>
              : <ul>{section.lines.map((line) => <li key={line}>{line}</li>)}</ul>}
          </div>
        ))}
        {rendered.checklist.length > 0 && <div className="plan-section"><h3>What to do next</h3>
          <ul className="plan-checklist">{rendered.checklist.map((line) => <li key={line}>{line}</li>)}</ul></div>}
        {rendered.prompts.length > 0 && <div className="plan-section"><h3>Prompts ({rendered.prompts.length})</h3>
          {rendered.prompts.map((prompt) => (
            <details key={prompt.id} className="work-details">
              <summary>{prompt.id} · {prompt.title}</summary>
              <pre className="text-preview" tabIndex={0}>{prompt.body}</pre>
              <button type="button" onClick={() => void copy(prompt.body, prompt.id)}>Copy prompt</button>
            </details>
          ))}
        </div>}
        <div className="work-actions">
          {style === 'agent' && <button type="button" className="work-primary"
            onClick={() => void copy(rendered.prompts.map((prompt) => prompt.body).join('\n\n'), 'All prompts')}>Copy all prompts</button>}
          <button type="button" onClick={() => downloadText(`propagate-${plan.origin}-${style}.md`, renderPlanMarkdown(plan, style), 'text/markdown')}>
            Download Markdown
          </button>
        </div>
      </div>
    </section>
  );
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
