import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { transcribeAudio } from '@src/research/interview-client';
import type { RuntimeSession } from '@src/research/runtime-client';
import { initialSpeech, speechErrorMessage, speechReducer, voiceSupport, type VoiceSupport } from '@src/research/speech';

// The Web Speech API is not in every TypeScript DOM lib, and Safari still prefixes it.
interface RecognitionResult { readonly isFinal: boolean; readonly 0: { readonly transcript: string } }
interface RecognitionEvent { readonly results: ArrayLike<RecognitionResult> }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onstart: (() => void) | null; onend: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null; onerror: ((event: { error: string }) => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

export interface Voice {
  readonly support: VoiceSupport;
  readonly state: ReturnType<typeof speechReducer>;
  start(): void;
  stop(): void;
  reset(): void;
}

/** Talk instead of typing: on-device speech recognition when available, otherwise record and transcribe. */
export function useVoice(session: RuntimeSession, serverTranscription: boolean): Voice {
  const [state, dispatch] = useReducer(speechReducer, initialSpeech);
  const support = useMemo(() => voiceSupport({
    speechRecognition: recognitionConstructor() !== null, mediaRecorder: canRecord(), serverTranscription,
  }), [serverTranscription]);
  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);

  const release = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  useEffect(() => () => {
    recognition.current?.abort();
    if (recorder.current?.state === 'recording') recorder.current.stop();
    release();
  }, [release]);

  const startBrowser = useCallback(() => {
    const Constructor = recognitionConstructor();
    if (!Constructor) return;
    const instance = new Constructor();
    instance.lang = navigator.language || 'en';
    instance.continuous = true;
    instance.interimResults = true;
    instance.onstart = () => dispatch({ type: 'listening' });
    instance.onresult = (event) => {
      let final = '';
      let interim = '';
      for (const result of Array.from(event.results)) {
        if (result.isFinal) final += result[0].transcript;
        else interim += result[0].transcript;
      }
      dispatch({ type: 'heard', final, interim });
    };
    instance.onerror = (event) => { if (event.error !== 'aborted') dispatch({ type: 'failed', message: speechErrorMessage(event.error) }); };
    instance.onend = () => { recognition.current = null; dispatch({ type: 'stop' }); };
    recognition.current = instance;
    instance.start();
  }, []);

  const startServer = useCallback(async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      dispatch({ type: 'failed', message: speechErrorMessage(error instanceof DOMException ? error.name : 'unknown') });
      return;
    }
    const chunks: Blob[] = [];
    const instance = new MediaRecorder(stream.current);
    instance.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    instance.onstop = () => {
      release();
      recorder.current = null;
      dispatch({ type: 'transcribing' });
      transcribeAudio(session, new Blob(chunks, { type: instance.mimeType || 'audio/webm' }), navigator.language)
        .then((text) => dispatch({ type: 'transcribed', text }),
          (error: unknown) => dispatch({ type: 'failed', message: error instanceof Error ? error.message : speechErrorMessage('unknown') }));
    };
    recorder.current = instance;
    instance.start();
    dispatch({ type: 'listening' });
  }, [session, release]);

  const start = useCallback(() => {
    if (support === 'none') return;
    dispatch({ type: 'start' });
    if (support === 'browser') startBrowser();
    else void startServer();
  }, [support, startBrowser, startServer]);

  const stop = useCallback(() => {
    recognition.current?.stop();
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }, []);

  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  return { support, state, start, stop, reset };
}
