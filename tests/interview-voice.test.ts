// Agent interview A4: server transcription (fallback for browsers without on-device speech) and
// the browser speech state machine.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeepgramTranscriber, TranscriptionError, transcriberFromEnvironment } from '../server/transcription.ts';
import { initialSpeech, speechReducer, voiceSupport } from '../src/research/speech.ts';

const audio = new Uint8Array([1, 2, 3, 4]);

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { fetcher: fetcher as typeof fetch, calls };
}

test('Deepgram transcription sends raw audio and returns the best transcript', async () => {
  const { fetcher, calls } = fakeFetch(200, { results: { channels: [{ alternatives: [{ transcript: ' Teams lose context. ' }] }] } });
  const transcriber = createDeepgramTranscriber({ apiKey: 'dg-test', model: 'nova-3', fetch: fetcher });
  const text = await transcriber.transcribe(audio, 'audio/webm', AbortSignal.timeout(1_000), 'en-AU');
  assert.equal(text, 'Teams lose context.');
  const [{ url, init }] = calls;
  assert.match(url, /^https:\/\/api\.deepgram\.com\/v1\/listen\?/);
  assert.match(url, /model=nova-3/);
  assert.match(url, /smart_format=true/);
  assert.match(url, /language=en-AU/);
  assert.equal((init.headers as Record<string, string>).Authorization, 'Token dg-test');
  assert.equal((init.headers as Record<string, string>)['Content-Type'], 'audio/webm');
  assert.equal(init.body, audio);
  assert.match(transcriber.name, /Deepgram/);
});

test('transcription failures are typed and never echo the upstream body', async () => {
  const rejected = createDeepgramTranscriber({ apiKey: 'k', model: 'nova-3', fetch: fakeFetch(401, { err_msg: 'secret detail' }).fetcher });
  await assert.rejects(rejected.transcribe(audio, 'audio/webm', AbortSignal.timeout(1_000)),
    (error: unknown) => error instanceof TranscriptionError && error.code === 'UPSTREAM_REJECTED' && !error.message.includes('secret'));
  const empty = createDeepgramTranscriber({ apiKey: 'k', model: 'nova-3', fetch: fakeFetch(200, { results: { channels: [] } }).fetcher });
  await assert.rejects(empty.transcribe(audio, 'audio/webm', AbortSignal.timeout(1_000)),
    (error: unknown) => error instanceof TranscriptionError && error.code === 'NO_SPEECH');
});

test('server transcription is an explicit opt-in that also needs a key', () => {
  assert.equal(transcriberFromEnvironment({}), null);
  assert.equal(transcriberFromEnvironment({ DEEPGRAM_API_KEY: 'k' }), null, 'a key alone never uploads audio');
  assert.match(transcriberFromEnvironment({ DEEPGRAM_API_KEY: 'k', USERLY_TRANSCRIPTION_PROVIDER: 'deepgram' })?.name ?? '', /nova-3/);
  assert.match(transcriberFromEnvironment({ DEEPGRAM_API_KEY: 'k', USERLY_TRANSCRIPTION_PROVIDER: 'deepgram', USERLY_TRANSCRIPTION_MODEL: 'nova-2' })?.name ?? '', /nova-2/);
  assert.throws(() => transcriberFromEnvironment({ USERLY_TRANSCRIPTION_PROVIDER: 'deepgram' }), /DEEPGRAM_API_KEY/);
  assert.throws(() => transcriberFromEnvironment({ USERLY_TRANSCRIPTION_PROVIDER: 'other' }), /not available/);
});

test('voice support prefers on-device speech, then server transcription, else none', () => {
  assert.equal(voiceSupport({ speechRecognition: true, mediaRecorder: true, serverTranscription: true }), 'browser');
  assert.equal(voiceSupport({ speechRecognition: false, mediaRecorder: true, serverTranscription: true }), 'server');
  assert.equal(voiceSupport({ speechRecognition: false, mediaRecorder: true, serverTranscription: false }), 'none');
  assert.equal(voiceSupport({ speechRecognition: false, mediaRecorder: false, serverTranscription: true }), 'none');
});

test('the speech state machine shows live words, keeps finals and recovers from errors', () => {
  let state = speechReducer(initialSpeech, { type: 'start' });
  assert.equal(state.status, 'requesting');
  state = speechReducer(state, { type: 'listening' });
  state = speechReducer(state, { type: 'heard', final: 'Teams lose', interim: ' cont' });
  assert.equal(state.status, 'listening');
  assert.equal(state.transcript, 'Teams lose cont');
  state = speechReducer(state, { type: 'heard', final: 'Teams lose context', interim: '' });
  state = speechReducer(state, { type: 'stop' });
  assert.equal(state.status, 'idle');
  assert.equal(state.transcript, 'Teams lose context', 'the words stay for review');

  const uploading = speechReducer(speechReducer(initialSpeech, { type: 'listening' }), { type: 'transcribing' });
  assert.equal(uploading.status, 'transcribing');
  const done = speechReducer(uploading, { type: 'transcribed', text: 'From the server' });
  assert.deepEqual([done.status, done.transcript], ['idle', 'From the server']);

  const denied = speechReducer(state, { type: 'failed', message: 'Microphone access is blocked.' });
  assert.deepEqual([denied.status, denied.error], ['error', 'Microphone access is blocked.']);
  const again = speechReducer(denied, { type: 'start' });
  assert.deepEqual([again.status, again.error, again.transcript], ['requesting', null, '']);
  assert.equal(speechReducer(again, { type: 'reset' }).status, 'idle');
});
