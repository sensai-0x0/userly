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
  /** Finish listening and keep the words for review. */
  stop(): void;
  /** Stop at once and discard anything still on its way (used when the answer is sent). */
  cancel(): void;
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
  /** Bumped on every start, cancel and unmount; results from an older generation are ignored. */
  const generation = useRef(0);

  const release = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  const halt = useCallback(() => {
    generation.current += 1;
    recognition.current?.abort();
    recognition.current = null;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    recorder.current = null;
    release();
  }, [release]);

  useEffect(() => halt, [halt]);

  const startBrowser = useCallback((run: number) => {
    const Constructor = recognitionConstructor();
    if (!Constructor) return;
    const instance = new Constructor();
    const current = () => generation.current === run;
    instance.lang = navigator.language || 'en';
    instance.continuous = true;
    instance.interimResults = true;
    instance.onstart = () => { if (current()) dispatch({ type: 'listening' }); };
    instance.onresult = (event) => {
      if (!current()) return;
      let final = '';
      let interim = '';
      for (const result of Array.from(event.results)) {
        if (result.isFinal) final += result[0].transcript;
        else interim += result[0].transcript;
      }
      dispatch({ type: 'heard', final, interim });
    };
    instance.onerror = (event) => {
      if (current() && event.error !== 'aborted') dispatch({ type: 'failed', message: speechErrorMessage(event.error) });
    };
    instance.onend = () => {
      if (!current()) return;
      recognition.current = null;
      dispatch({ type: 'stop' });
    };
    recognition.current = instance;
    instance.start();
  }, []);

  const startServer = useCallback(async (run: number) => {
    const current = () => generation.current === run;
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (current()) dispatch({ type: 'failed', message: speechErrorMessage(error instanceof DOMException ? error.name : 'unknown') });
      return;
    }
    // Cancelled, stopped or unmounted while the permission prompt was open: close the microphone.
    if (!current()) {
      media.getTracks().forEach((track) => track.stop());
      return;
    }
    stream.current = media;
    const chunks: Blob[] = [];
    const instance = new MediaRecorder(media);
    instance.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    instance.onstop = () => {
      release();
      if (!current()) return;
      recorder.current = null;
      dispatch({ type: 'transcribing' });
      transcribeAudio(session, new Blob(chunks, { type: instance.mimeType || 'audio/webm' }), navigator.language)
        .then((text) => { if (current()) dispatch({ type: 'transcribed', text }); },
          (error: unknown) => { if (current()) dispatch({ type: 'failed', message: error instanceof Error ? error.message : speechErrorMessage('unknown') }); });
    };
    recorder.current = instance;
    instance.start();
    dispatch({ type: 'listening' });
  }, [session, release]);

  const start = useCallback(() => {
    if (support === 'none') return;
    halt();
    const run = generation.current;
    dispatch({ type: 'start' });
    if (support === 'browser') startBrowser(run);
    else void startServer(run);
  }, [support, halt, startBrowser, startServer]);

  const stop = useCallback(() => {
    // Stop before the microphone opened counts as cancel: nothing was heard yet.
    if (!recognition.current && !recorder.current) {
      halt();
      dispatch({ type: 'reset' });
      return;
    }
    recognition.current?.stop();
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }, [halt]);

  const cancel = useCallback(() => {
    halt();
    dispatch({ type: 'reset' });
  }, [halt]);

  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  return { support, state, start, stop, cancel, reset };
}
