// Server speech-to-text, the fallback for browsers without on-device speech recognition. One
// adapter (Deepgram, plain REST) behind a small interface so the provider can change without
// touching the interview. Audio is held in memory for one request only: never stored or logged,
// and upstream error bodies are never echoed back.
export type TranscriptionErrorCode = 'UPSTREAM_REJECTED' | 'UPSTREAM_RATE_LIMITED' | 'UPSTREAM_FAILED' | 'NO_SPEECH';

export class TranscriptionError extends Error {
  readonly code: TranscriptionErrorCode;
  constructor(code: TranscriptionErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'TranscriptionError';
    this.code = code;
  }
}

export interface Transcriber {
  readonly name: string;
  transcribe(audio: Uint8Array, contentType: string, signal: AbortSignal, language?: string): Promise<string>;
}

export interface DeepgramOptions {
  readonly apiKey: string;
  readonly model: string;
  readonly fetch?: typeof fetch;
}

const deepgramUrl = 'https://api.deepgram.com/v1/listen';

interface DeepgramResponse { results?: { channels?: { alternatives?: { transcript?: string }[] }[] } }

export function createDeepgramTranscriber(options: DeepgramOptions): Transcriber {
  const request = options.fetch ?? fetch;
  return {
    name: 'Deepgram (' + options.model + ')',
    async transcribe(audio, contentType, signal, language) {
      const query = new URLSearchParams({ model: options.model, smart_format: 'true', punctuate: 'true' });
      if (language) query.set('language', language);
      let response: Response;
      try {
        response = await request(deepgramUrl + '?' + query.toString(), {
          method: 'POST', headers: { Authorization: 'Token ' + options.apiKey, 'Content-Type': contentType }, body: audio, signal,
        });
      } catch (error) {
        throw new TranscriptionError('UPSTREAM_FAILED', 'The transcription service could not be reached.', { cause: error });
      }
      if (response.status === 429) throw new TranscriptionError('UPSTREAM_RATE_LIMITED', 'The transcription service is busy.');
      if (!response.ok) {
        throw new TranscriptionError(response.status < 500 ? 'UPSTREAM_REJECTED' : 'UPSTREAM_FAILED',
          'The transcription service returned HTTP ' + response.status + '.');
      }
      const body = await response.json().catch(() => ({})) as DeepgramResponse;
      const text = body.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? '';
      if (!text) throw new TranscriptionError('NO_SPEECH', 'No speech was recognised in the recording.');
      return text;
    },
  };
}

export interface TranscriptionEnvironment {
  readonly DEEPGRAM_API_KEY?: string;
  readonly USERLY_TRANSCRIPTION_PROVIDER?: string;
  readonly USERLY_TRANSCRIPTION_MODEL?: string;
}

/** Deepgram when its key is set (or named explicitly); null keeps voice on-device only. */
export function transcriberFromEnvironment(environment: TranscriptionEnvironment): Transcriber | null {
  const apiKey = environment.DEEPGRAM_API_KEY?.trim();
  const name = environment.USERLY_TRANSCRIPTION_PROVIDER?.trim() || (apiKey ? 'deepgram' : 'none');
  if (name === 'none') return null;
  if (name !== 'deepgram') throw new Error('USERLY_TRANSCRIPTION_PROVIDER "' + name + '" is not available in this build.');
  if (!apiKey) throw new Error('USERLY_TRANSCRIPTION_PROVIDER is deepgram but DEEPGRAM_API_KEY is not set.');
  return createDeepgramTranscriber({ apiKey, model: environment.USERLY_TRANSCRIPTION_MODEL?.trim() || 'nova-3' });
}
