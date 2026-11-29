import type { LanguageMode } from '../types/runtime';

export interface SpeechRecognitionResultPayload {
  transcript: string;
  confidence: number | null; // null if browser provider does not expose a value
  isFinal: boolean;
}

export type SpeechErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'unknown';

export interface SpeechRecognitionErrorPayload {
  code: SpeechErrorCode;
  message: string;
}

export interface SpeechProviderCallbacks {
  onStart: () => void;
  onResult: (payload: SpeechRecognitionResultPayload) => void;
  onError: (error: SpeechRecognitionErrorPayload) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionProvider {
  readonly id: string;
  readonly displayName: string;
  readonly limitationsDisclosure: string;
  isSupported(): boolean;
  start(language: LanguageMode, callbacks: SpeechProviderCallbacks): Promise<void>;
  stop(): void;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence?: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getBrowserSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export class BrowserSpeechRecognitionProvider implements SpeechRecognitionProvider {
  public readonly id = 'browser-web-speech';
  public readonly displayName = 'Browser Speech Recognition (Web Speech API)';
  public readonly limitationsDisclosure =
    'Uses the browser built-in SpeechRecognition API (supported best in Chromium/Edge on localhost or HTTPS). SpeechRecognition routes audio through browser-managed services (requiring network connectivity) and manages its own audio capture pipeline; echo cancellation and noise suppression depend on browser/OS support. Use the accessible command input below for keyboard or Wispr Flow dictation at any time.';

  private recognition: BrowserSpeechRecognition | null = null;
  private timeoutId: number | null = null;
  private generation = 0;

  public isSupported(): boolean {
    return getBrowserSpeechRecognitionCtor() !== null;
  }

  private clearTimer(): void {
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  public async start(language: LanguageMode, callbacks: SpeechProviderCallbacks): Promise<void> {
    this.stop();
    const generation = this.generation;
    const current = () => generation === this.generation;
    let finished = false;
    let delivered = false;
    const finish = (error?: SpeechRecognitionErrorPayload) => {
      if (!current() || finished) return;
      finished = true;
      this.clearTimer();
      this.recognition = null;
      if (error) callbacks.onError(error);
      callbacks.onEnd();
    };

    const Ctor = getBrowserSpeechRecognitionCtor();
    if (!Ctor) {
      finish({ code: 'unsupported', message: 'Voice recognition is unavailable in this browser. Use the keyboard or Wispr Flow command input.' });
      return;
    }

    // Check the device once per turn, but never hold a competing stream.
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        if (!current()) return;
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          finish({ code: 'permission-denied', message: 'Microphone permission was denied. Allow access or use the command input.' });
          return;
        }
        if (name === 'NotFoundError' || name === 'NotReadableError') {
          finish({ code: 'audio-capture', message: 'The microphone is unavailable. Connect a microphone or use the command input.' });
          return;
        }
      }
    }
    // Stop may have been requested while the permission prompt was open.
    if (!current()) return;
    const recognition = new Ctor();
    this.recognition = recognition;
    recognition.lang = language === 'te-IN' ? 'te-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => { if (current() && !finished) callbacks.onStart(); };
    recognition.onresult = (event) => {
      if (!current() || finished || delivered) return;
      const first = event.results?.[0];
      const alt = first?.[0];
      if (!first?.isFinal || !alt) return;
      const transcript = alt?.transcript?.trim() ?? '';
      if (!transcript) {
        finish({ code: 'no-speech', message: 'I did not hear a command. Please repeat.' });
        try { recognition.abort(); } catch { /* browser already ended */ }
        return;
      }
      delivered = true;
      const confidence = typeof alt.confidence === 'number' && Number.isFinite(alt.confidence) && alt.confidence > 0
        ? alt.confidence : null;
      callbacks.onResult({ transcript, confidence, isFinal: true });
      // Wait for the actual end event before starting another turn.
      // The timeout also covers browsers which fail to dispatch onend.
    };

    recognition.onerror = (event) => {
      if (!current() || finished) return;
      const map: Record<string, SpeechErrorCode> = {
        'not-allowed': 'permission-denied', 'service-not-allowed': 'permission-denied',
        'no-speech': 'no-speech', 'audio-capture': 'audio-capture',
        network: 'network', aborted: 'aborted',
      };
      const code = map[event.error] ?? 'unknown';
      const messages: Record<SpeechErrorCode, string> = {
        'permission-denied': 'Microphone access is denied. Allow access or use the command input.',
        'no-speech': 'I did not hear anything. Please repeat your command.',
        'audio-capture': 'Could not capture microphone audio.',
        network: 'Voice recognition network error. Check connectivity or use the command input.',
        timeout: 'Listening timed out.',
        aborted: 'Listening was stopped.',
        unsupported: 'Voice recognition is unavailable.',
        unknown: 'Voice recognition encountered an error. Please try again.',
      };
      // Do not report a second error after a final result has been delivered.
      finish(delivered ? undefined : { code, message: messages[code] });
    };
    recognition.onend = () => finish(delivered ? undefined : {
      code: 'no-speech', message: 'No command was recognized. Please repeat.',
    });
    this.timeoutId = window.setTimeout(() => {
      if (!current() || finished) return;
      finish(delivered ? undefined : { code: 'timeout', message: 'Listening timed out. Please repeat.' });
      try { recognition.abort(); } catch { /* browser already ended */ }
    }, 10000);
    try {
      recognition.start();
    } catch {
      finish({ code: 'unknown', message: 'Unable to start voice recognition. Please try again.' });
    }
  }

  public stop(): void {
    this.generation += 1;
    this.clearTimer();
    const recognition = this.recognition;
    this.recognition = null;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try { recognition.abort(); } catch { /* browser already ended */ }
    }
  }
}
