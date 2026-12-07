import { useEffect, useState } from 'react';
import {
  llmModelsResponse, llmProviderId, llmProvidersPath, llmProvidersResponse,
  type LlmModelsResponse, type LlmProvider, type LlmProviderId,
} from '@src/research/llm-catalog-contracts';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, requestApi } from '@src/research/stage-client';
import { PageHeading } from './AreaPages';

export function ModelSettings({ session }: { session: RuntimeSession | null }) {
  return (
    <div className="area-page">
      <PageHeading icon="spark" title="Language models" detail="Browse model IDs available from each provider." />
      {session ? <ProviderPicker token={session.token} /> : (
        <p className="work-note"><a href="#settings/workflow">Connect to the workflow service</a> to browse models.</p>
      )}
    </div>
  );
}

function ProviderPicker({ token }: { token: string }) {
  const [providers, setProviders] = useState<LlmProvider[] | null>(null);
  const [provider, setProvider] = useState<LlmProviderId | ''>('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    requestApi(llmProvidersPath, llmProvidersResponse, { token, signal: controller.signal }).then(
      (result) => { if (!controller.signal.aborted) setProviders(result); },
      (failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); },
    );
    return () => controller.abort();
  }, [token]);

  if (error) return <p className="work-error" role="alert">{error}</p>;
  if (!providers) return <p className="work-note" role="status">Loading providers…</p>;

  return (
    <div className="work-card work-content">
      <label className="work-field">Provider
        <select value={provider} onChange={(event) => {
          const selected = llmProviderId.safeParse(event.target.value);
          setProvider(selected.success ? selected.data : '');
        }}>
          <option value="">Select a provider</option>
          {providers.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}
        </select>
      </label>
      {provider && <ModelPicker key={provider} provider={provider} token={token} />}
    </div>
  );
}

function ModelPicker({ provider, token }: { provider: LlmProviderId; token: string }) {
  const [catalog, setCatalog] = useState<LlmModelsResponse | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestApi(`${llmProvidersPath}/${provider}/models`, llmModelsResponse, { token, signal: controller.signal }).then(
      (result) => { if (!controller.signal.aborted) setCatalog(result); },
      (failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); },
    );
    return () => controller.abort();
  }, [provider, token, refresh]);

  const localSuggestions = provider === 'ollama' && catalog?.source === 'reference';
  const loading = !catalog && !error;
  return (
    <>
      <p className="work-note" role="status">
        {loading && 'Loading models…'}
        {catalog?.source === 'reference' && catalog.notice}
        {catalog?.source === 'live' && catalog.models.length === 0 && (
          provider === 'ollama' ? 'No models are installed in Ollama.' : 'This provider returned no models for the configured key.'
        )}
      </p>
      {error && <p className="work-error" role="alert">{error}</p>}
      {catalog && localSuggestions && catalog.models.length > 0 && (
        <p className="work-note">Suggested Ollama installs: {catalog.models.map(({ id }) => id).join(', ')}.</p>
      )}
      {catalog && !localSuggestions && catalog.models.length > 0 && (
        <label className="work-field">{catalog.source === 'reference' ? 'Reference model' : 'Model'}
          <select defaultValue="">
            <option value="">Select a model</option>
            {catalog.models.map(({ id, label }) => (
              <option value={id} key={id}>{label === id ? id : `${label} (${id})`}</option>
            ))}
          </select>
        </label>
      )}
      <div className="work-actions">
        <button type="button" disabled={loading} onClick={() => {
          setCatalog(null);
          setError('');
          setRefresh(refresh + 1);
        }}>Refresh models</button>
      </div>
    </>
  );
}
