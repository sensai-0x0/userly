import { useState, type FormEvent } from 'react';
import { assessIntake } from 'sensai-uiux/src/intake/missing-fields';
import { selectMethods } from 'sensai-uiux/src/methods/select';
import { planSampling } from 'sensai-uiux/src/sampling/plan';
import { ResearchContext, RESEARCH_TYPES, SINGLE_TYPES } from 'sensai-uiux/src/schemas/context';
import { downloadText } from '@src/research/drafts';
import type { Brief, Workspace } from '@src/research/workspace';

const labels: Record<string, string> = {
  project: 'Project slug',
  product: 'Product',
  decision: 'Decision to inform',
  research_questions: 'Research questions',
  audience: 'Audience segments',
  research_type: 'Research type',
  constraints: 'Constraints',
  privacy_posture: 'Privacy and consent plan',
  components: 'Mixed-method components',
};

const lines = (input: string) => input.split('\n').map((line) => line.trim()).filter(Boolean);
const text = (data: FormData, field: string) => String(data.get(field) ?? '').trim();

export function IntakePanel({
  state, onSave,
}: { state: Workspace; onSave: (brief: Brief, journey: string) => void }) {
  const [type, setType] = useState<NonNullable<Brief['research_type']> | ''>(state.brief.research_type ?? '');
  const brief = state.brief;
  const intake = assessIntake(brief);
  const parsed = intake.complete ? ResearchContext.safeParse(brief) : undefined;
  const context = parsed?.success ? parsed.data : undefined;
  const methods = context && selectMethods(context);
  const sampling = context && planSampling(context);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const surveyValues = ['population', 'confidence', 'margin', 'sampling_frame', 'non_response_risks'];
    const survey = surveyValues.some((field) => text(data, field)) ? {
      population: text(data, 'population') ? Number(data.get('population')) : undefined,
      confidence: text(data, 'confidence') ? Number(data.get('confidence')) : undefined,
      margin: text(data, 'margin') ? Number(data.get('margin')) / 100 : undefined,
      sampling_frame: text(data, 'sampling_frame'),
      non_response_risks: lines(text(data, 'non_response_risks')),
    } : undefined;

    onSave({
      ...brief,
      project: text(data, 'project') || undefined,
      product: text(data, 'product') || undefined,
      decision: text(data, 'decision') || undefined,
      research_questions: lines(text(data, 'research_questions')),
      audience: lines(text(data, 'audience')),
      constraints: lines(text(data, 'constraints')),
      privacy_posture: text(data, 'privacy_posture') || undefined,
      research_type: type || undefined,
      components: type === 'mixed-methods'
        ? SINGLE_TYPES.filter((item) => data.getAll('components').includes(item))
        : undefined,
      hypotheses: lines(text(data, 'hypotheses')),
      survey_parameters: survey,
    }, text(data, 'journey'));
  }

  return (
    <>
      <section className="work-card" aria-labelledby="intake-heading">
        <div className="work-heading">
          <div><h2 id="intake-heading">Study details</h2><p>Save a partial intake or complete the inputs for method and sampling recommendations.</p></div>
          <span className="work-badge">{intake.complete ? 'Complete' : `${intake.missing.length} open fields`}</span>
        </div>
        <form className="work-form" onSubmit={submit}>
          <div className="fields">
            <label>Project slug<input name="project" defaultValue={brief.project} placeholder="checkout-research" pattern="[a-z0-9][a-z0-9\-]{0,62}" maxLength={63} /></label>
            <label>Product<input name="product" defaultValue={brief.product} maxLength={120} /></label>
            <label>Decision to inform<input name="decision" defaultValue={brief.decision} maxLength={300} /></label>
            <label>Web journey<input name="journey" defaultValue={state.journey} maxLength={180} /></label>
            <label>Research type<select value={type} onChange={(event) => {
              const selected = RESEARCH_TYPES.find((item) => item === event.target.value);
              setType(selected ?? '');
            }}>
              <option value="">Choose a type</option>
              {RESEARCH_TYPES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select></label>
            <label>Privacy and consent plan<input name="privacy_posture" defaultValue={brief.privacy_posture} maxLength={300} /></label>
            {type === 'mixed-methods' && (
              <fieldset className="wide">
                <legend>Mixed-method components</legend>
                <div className="checkboxes">
                  {SINGLE_TYPES.map((item) => <label key={item} className="check"><input type="checkbox" name="components" value={item} defaultChecked={brief.components?.includes(item)} />{item}</label>)}
                </div>
              </fieldset>
            )}
            <label>Research questions<textarea name="research_questions" defaultValue={brief.research_questions?.join('\n')} placeholder="One question per line" maxLength={2000} /></label>
            <label>Audience segments<textarea name="audience" defaultValue={brief.audience?.join('\n')} placeholder="One proposed segment per line" maxLength={2000} /></label>
            <label>Constraints<textarea name="constraints" defaultValue={brief.constraints?.join('\n')} placeholder="One constraint per line" maxLength={2000} /></label>
            <label>Hypotheses<textarea name="hypotheses" defaultValue={brief.hypotheses?.join('\n')} placeholder="One hypothesis per line" maxLength={2000} /></label>
          </div>
          {(type === 'survey' || type === 'mixed-methods') && (
            <details className="work-details" open={Boolean(brief.survey_parameters)}>
              <summary>Survey sizing inputs</summary>
              <div className="fields">
                <label>Population<input type="number" name="population" min={1} defaultValue={brief.survey_parameters?.population} /></label>
                <label>Confidence<select name="confidence" defaultValue={brief.survey_parameters?.confidence ?? ''}>
                  <option value="">Choose confidence</option><option value="0.9">90%</option><option value="0.95">95%</option><option value="0.99">99%</option>
                </select></label>
                <label>Margin of error (%)<input name="margin" type="number" min="0.01" max="49.99" step="0.01" defaultValue={brief.survey_parameters?.margin ? brief.survey_parameters.margin * 100 : undefined} /></label>
                <label>Sampling frame<input name="sampling_frame" defaultValue={brief.survey_parameters?.sampling_frame} maxLength={300} /></label>
                <label className="wide">Non-response risks<textarea name="non_response_risks" defaultValue={brief.survey_parameters?.non_response_risks?.join('\n')} maxLength={1000} /></label>
              </div>
            </details>
          )}
          <div className="work-actions">
            <button className="work-primary" type="submit">Save research intake</button>
            {context && <button type="button" onClick={() => downloadText('context.json', JSON.stringify(context, null, 2) + '\n', 'application/json')}>Download context.json</button>}
          </div>
        </form>
        {!intake.complete && (
          <div className="work-note">
            {intake.missing.length > 0 && <p><strong>Still needed</strong> {intake.missing.map((field) => labels[field] || field).join(', ')}.</p>}
            {intake.suggested_research_type && <p>Suggested type from keywords: {intake.suggested_research_type}. Confirm it before saving.</p>}
            {intake.errors.length > 0 && <ul>{intake.errors.map((error) => <li key={error}>{error}</li>)}</ul>}
          </div>
        )}
      </section>

      {methods && (
        <section className="work-card" aria-labelledby="method-heading">
          <div className="work-heading"><h2 id="method-heading">Methods and sampling</h2><a href="#library/methodology">Methodology</a></div>
          {methods.ok ? (
            <div className="work-content">
              <ul className="data-list">{methods.methods.map((method) => <li key={method.id}><strong>{method.name}</strong><span>{method.rationale} · {method.triggered_by}</span></li>)}</ul>
              {methods.conditional_artifacts.length > 0 && <details className="work-details"><summary>Conditional artifacts</summary>
                <ul>{methods.conditional_artifacts.map((artifact) => <li key={artifact.artifact}><code>{artifact.artifact}</code> · {artifact.need} · {artifact.triggered_by}</li>)}</ul>
              </details>}
              {sampling?.ok && (
                <div className="sampling-result">
                  <h3>Recruitment planning</h3>
                  {sampling.requirements.length > 0 && <ul>{sampling.requirements.map((item) => <li key={item.method}>{item.method}: {item.total} planned · {item.rule.source}</li>)}</ul>}
                  {sampling.asks.length > 0 && <ul>{sampling.asks.map((item) => <li key={item.method}>{item.question}</li>)}</ul>}
                  {sampling.saturation.length > 0 && <details className="work-details"><summary>Saturation criteria</summary><ul>{sampling.saturation.map((item) => <li key={item}>{item}</li>)}</ul></details>}
                  <details className="work-details"><summary>Screener and limitations</summary>
                    <ul>{[...sampling.screener, ...sampling.limitations].map((item) => <li key={item.from}>{item.criterion} · {item.from}</li>)}</ul>
                  </details>
                </div>
              )}
              {sampling && !sampling.ok && <p>{'error' in sampling ? sampling.error : sampling.ask}</p>}
            </div>
          ) : <p className="work-content">{methods.ask}</p>}
        </section>
      )}
    </>
  );
}
