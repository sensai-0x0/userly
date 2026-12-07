// Voice input state for the interview: a small pure state machine shared by on-device speech
// recognition and server transcription. The transcript is kept for review; nothing is sent until
// the person sends it.
export type VoiceSupport = 'browser' | 'server' | 'none';

/** On-device recognition first (instant, nothing leaves the device's speech engine), then upload. */
export function voiceSupport(capabilities: { speechRecognition: boolean; mediaRecorder: boolean; serverTranscription: boolean }): VoiceSupport {
  if (capabilities.speechRecognition) return 'browser';
  if (capabilities.mediaRecorder && capabilities.serverTranscription) return 'server';
  return 'none';
}

export type SpeechStatus = 'idle' | 'requesting' | 'listening' | 'transcribing' | 'error';

export interface SpeechState {
  readonly status: SpeechStatus;
  /** Final words plus the live, still-changing tail. */
  readonly transcript: string;
  readonly error: string | null;
}

export const initialSpeech: SpeechState = { status: 'idle', transcript: '', error: null };

export type SpeechEvent =
  | { readonly type: 'start' }
  | { readonly type: 'listening' }
  | { readonly type: 'heard'; readonly final: string; readonly interim: string }
  | { readonly type: 'stop' }
  | { readonly type: 'transcribing' }
  | { readonly type: 'transcribed'; readonly text: string }
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'reset' };

export function speechReducer(state: SpeechState, event: SpeechEvent): SpeechState {
  switch (event.type) {
    case 'start': return { status: 'requesting', transcript: '', error: null };
    case 'listening': return { ...state, status: 'listening', error: null };
    case 'heard': return { ...state, transcript: (event.final + event.interim).trim() };
    case 'stop': return { ...state, status: 'idle' };
    case 'transcribing': return { ...state, status: 'transcribing' };
    case 'transcribed': return { status: 'idle', transcript: event.text.trim(), error: null };
    case 'failed': return { ...state, status: 'error', error: event.message };
    case 'reset': return initialSpeech;
  }
}

/** Plain-language messages for the recognition errors people actually hit. */
export function speechErrorMessage(code: string): string {
  if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'NotAllowedError') {
    return 'Microphone access is blocked. Allow it in your browser’s site settings, or type instead.';
  }
  if (code === 'no-speech') return 'I didn’t catch anything. Try again a little closer to the microphone.';
  if (code === 'audio-capture' || code === 'NotFoundError') return 'No microphone was found. Connect one, or type instead.';
  if (code === 'network') return 'Speech recognition needs a connection right now. Type instead, or try again.';
  return 'Voice input stopped unexpectedly. Type instead, or try again.';
}
