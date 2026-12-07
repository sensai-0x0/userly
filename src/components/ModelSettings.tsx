// Settings › Models: one provider-first picker over the checked-in catalogue. The
// choice is saved per authenticated principal (or locally when disconnected); the
// server still validates every explicit choice and never substitutes another model.
import { useEffect, useId, useMemo, useState } from 'react';
import { fetchModelAvailability, type ModelAvailability } from '@src/llm/catalog-client';
import { defaultModelFor, modelsFor, type PublicLlmCatalog } from '@src/llm/catalog';
import { llmCatalog } from '@src/llm/catalog-data';
import { choiceLabel, type ModelChoice } from '@src/llm/preference';
import { useModelChoice } from '@src/llm/use-model-choice';
import type { RuntimeSession } from '@src/research/runtime-client';
import { Icon } from './ui/Icon';

type AvailabilityState =
  | { status: 'loading' }
  | { status: 'ready'; data: ModelAvailability }
  | { status: 'unavailable' };

const money = (value: number) => '$' + (value < 1 ? value.toFixed(2) : value.toFixed(0));
const tokens = (value: number) => value.toLocaleString('en-US');

function selectedModel(catalog: PublicLlmCatalog, choice: ModelChoice) {
  return typeof choice === 'object' ? catalog.models.find(({ id }) => id === choice.model) ?? null : null;
}

export function ModelSettings({ session }: { session: RuntimeSession | null }) {
  const { choice, setChoice } = useModelChoice(session?.userId ?? null);
  const [availability, setAvailability] = useState<AvailabilityState>({ status: 'loading' });
  const [notice, setNotice] = useState('');
  const described = useId();

  useEffect(() => {
    const controller = new AbortController();
    setAvailability({ status: 'loading' });
    fetchModelAvailability(controller.signal)
      .then((data) => setAvailability({ status: 'ready', data }))
      .catch(() => { if (!controller.signal.aborted) setAvailability({ status: 'unavailable' }); });
    return () => controller.abort();
  }, [session?.token]);

  const availableFor = (provider: string): boolean | null =>
    availability.status === 'ready' ? availability.data.providers.find(({ id }) => id === provider)?.available ?? false : null;
  const provider = typeof choice === 'object' ? choice.provider : null;
  const providerAvailability = provider ? availableFor(provider) : null;
  const model = useMemo(() => selectedModel(llmCatalog, choice), [choice]);
  const defaults = availability.status === 'ready' && availability.data.default
    ? choiceLabel(llmCatalog, availability.data.default)
    : null;

  function update(next: ModelChoice) {
    setChoice(next);
    setNotice('Saved: ' + choiceLabel(llmCatalog, next) + '.');
  }

  function chooseProvider(value: string) {
    if (value === '') return update('default');
    if (value === 'none') return update('deterministic');
    const fallback = defaultModelFor(llmCatalog, value);
    if (fallback) update(fallback);
  }

  function chooseModel(value: string) {
    if (!provider) return;
    update({ provider, model: value });
  }

  const providerValue = choice === 'default' ? '' : choice === 'deterministic' ? 'none' : choice.provider;
  const modelValue = choice === 'deterministic' ? '' : model?.id ?? (provider ? llmCatalog.providers.find(({ id }) => id === provider)?.defaultModel ?? '' : '');
  const models = provider ? modelsFor(llmCatalog, provider) : [];
  const unavailable = providerAvailability === false;

  return (
    <div className="area-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name="spark" size={23} /></span>
        <div>
          <h1>Models</h1>
          <p>Choose the language model used for documentation synthesis. Templates stay available without one.</p>
        </div>
        <span className="view-context">Catalogue {llmCatalog.retrievedAt}</span>
      </header>

      <section className="work-card" aria-labelledby="model-choice-heading">
        <div className="work-heading">
          <div>
            <h2 id="model-choice-heading">Your model choice</h2>
            <p>{session
              ? 'Saved in this browser for ' + session.userId + '. New runs use it; runs already recorded keep their model.'
              : 'Saved in this browser. Connect the workflow service to scope the choice to your account.'}</p>
          </div>
          <span className="work-badge" data-tone="neutral">
            {providerAvailability === true ? 'Provider available' : unavailable ? 'Provider not configured'
              : availability.status === 'loading' ? 'Checking availability' : availability.status === 'unavailable' ? 'Availability unknown' : 'Select a model'}
          </span>
        </div>
        <form className="work-form model-choice" onSubmit={(event) => event.preventDefault()}>
          <fieldset className="fields form-fields">
            <label>Provider
              <select value={providerValue} onChange={(event) => chooseProvider(event.target.value)} aria-describedby={described}>
                <option value="">Server default{defaults ? ' — ' + defaults : ''}</option>
                <option value="none">Deterministic templates (no model)</option>
                {llmCatalog.providers.map((item) => {
                  const state = availableFor(item.id);
                  return <option key={item.id} value={item.id} disabled={state === false && provider !== item.id}>
                    {item.label}{state === false ? ' — not configured' : ''}
                  </option>;
                })}
              </select>
            </label>
            <label>Model
              <select value={modelValue} onChange={(event) => chooseModel(event.target.value)} disabled={!provider || unavailable}>
                {!provider && <option value="">Choose a provider first</option>}
                {models.map((item) => <option key={item.id} value={item.id}>
                  {item.label} · ${money(item.inputPerMtok)} / ${money(item.outputPerMtok)} per Mtok
                </option>)}
              </select>
            </label>
          </fieldset>
          <p className="work-note" id={described}>
            {choice === 'default'
              ? 'The server chooses its deployment default; if none is configured, deterministic templates are used.'
              : choice === 'deterministic'
                ? 'No model is called. Every section comes from a deterministic template.'
                : unavailable
                  ? 'This provider has no adapter or credential on the server. Choose another provider, the server default, or deterministic templates.'
                  : providerAvailability === null
                    ? 'Availability is checked when the workflow service is reachable. An unavailable choice fails with a clear message; it is never swapped silently.'
                    : 'Only the context a stage needs is sent to the selected provider. Do not choose a model for work that cannot leave this machine.'}
          </p>
          {model && (
            <dl className="detail-list model-facts">
              <div><dt>Model</dt><dd>{model.label}</dd></div>
              <div><dt>Summary</dt><dd>{model.summary}</dd></div>
              <div><dt>Context</dt><dd>{tokens(model.contextWindow)} tokens · up to {tokens(model.maxOutputTokens)} output</dd></div>
              <div><dt>Price</dt><dd>${money(model.inputPerMtok)} input / ${money(model.outputPerMtok)} output per million tokens</dd></div>
              <div><dt>Knowledge cutoff</dt><dd>{model.knowledgeCutoff}</dd></div>
            </dl>
          )}
          <p className="sr-only" role="status" aria-live="polite">{notice}</p>
          {unavailable && <p className="work-error" role="alert">The selected provider is not configured on this server. Nothing runs until you choose an available option.</p>}
        </form>
      </section>

      <section className="work-card" aria-labelledby="catalogue-heading">
        <div className="work-heading">
          <div>
            <h2 id="catalogue-heading">Catalogue</h2>
            <p>Prices are US dollars per million tokens. {llmCatalog.providers.length} providers, {llmCatalog.models.length} models.</p>
          </div>
          {availability.status === 'unavailable' && <span className="work-badge" data-tone="neutral">Start the workflow service for availability</span>}
        </div>
        <div className="work-content model-scroll">
          <table className="model-table">
            <caption className="sr-only">Available language models, their providers, limits and prices</caption>            <thead>
              <tr><th scope="col">Model</th><th scope="col">Provider</th><th scope="col">Context</th><th scope="col">Output</th>
                <th scope="col">Input / Mtok</th><th scope="col">Output / Mtok</th><th scope="col">Cutoff</th></tr>
            </thead>
            <tbody>
              {llmCatalog.providers.flatMap((item) => {
                const state = availableFor(item.id);
                return modelsFor(llmCatalog, item.id).map((record) => (
                  <tr key={record.id} data-unavailable={state === false || undefined}>
                    <th scope="row">{record.label}</th>
                    <td>{item.label}{state === false ? ' (not configured)' : ''}</td>
                    <td>{tokens(record.contextWindow)}</td>
                    <td>{tokens(record.maxOutputTokens)}</td>
                    <td>${money(record.inputPerMtok)}</td>
                    <td>${money(record.outputPerMtok)}</td>
                    <td>{record.knowledgeCutoff}</td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
        <div className="work-content model-links">
          <p className="work-note">
            Model names, limits and prices come from the vendor documentation retrieved {llmCatalog.retrievedAt}.
            Availability reflects this server’s adapters and credentials, not the vendor’s status.
          </p>
          <ul className="link-list">
            {llmCatalog.providers.map((item) => (
              <li key={item.id}><a href={item.documentation} rel="noreferrer" target="_blank">{item.label} model documentation</a></li>
            ))}
          </ul>
          {!session && <p className="work-note">
            <a href="#settings/workflow">Connect the workflow service</a> to check live availability and save the choice against your principal.
          </p>}
        </div>
      </section>
    </div>
  );
}
