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

  public isSupported(): boolean {
    return getBrowserSpeechRecognitionCtor() !== null;
  }

  private clearTimer(): void {
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  public async start(
    language: LanguageMode,
    callbacks: SpeechProviderCallbacks
  ): Promise<void> {
    const Ctor = getBrowserSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError({
        code: 'unsupported',
        message:
          'Browser speech recognition is unavailable in this browser. Use the accessible command input with your keyboard or Wispr Flow.',
      });
      return;
    }

    // Preflight microphone permission & device check, then release immediately
    // so SpeechRecognition can open its own capture stream without driver contention.
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const preflightStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        preflightStream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          callbacks.onError({
            code: 'permission-denied',
            message:
              'Microphone permission was denied. Please allow microphone access or use the accessible keyboard command input.',
          });
          return;
        }
        if (name === 'NotFoundError') {
          callbacks.onError({
            code: 'audio-capture',
            message:
              'No microphone device was found. Please connect a microphone or use the accessible keyboard command input.',
          });
          return;
        }
      }
    }

    const recognition = new Ctor();
    this.recognition = recognition;
    recognition.lang = language === 'te-IN' ? 'te-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let receivedResult = false;

    this.clearTimer();
    this.timeoutId = window.setTimeout(() => {
      if (!receivedResult && this.recognition) {
        try {
          this.recognition.abort();
        } catch {
          // ignore
        }
        callbacks.onError({
          code: 'timeout',
          message: 'Listening timed out with no speech detected. Please try again.',
        });
      }
    }, 10000);

    recognition.onstart = () => {
      callbacks.onStart();
    };

    recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
      receivedResult = true;
      this.clearTimer();
      const first = event.results?.[0];
      const alt = first?.[0];
      const transcript = alt?.transcript?.trim() ?? '';
      // Never invent confidence if the browser does not expose a finite number
      const rawConfidence =
        typeof alt?.confidence === 'number' && Number.isFinite(alt.confidence) && alt.confidence > 0
          ? alt.confidence
          : null;

      if (!transcript) {
        callbacks.onError({
          code: 'no-speech',
          message: 'No speech was recognized. Please repeat your command.',
        });
        return;
      }

      callbacks.onResult({
        transcript,
        confidence: rawConfidence,
        isFinal: Boolean(first?.isFinal),
      });
    };

    recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
      this.clearTimer();
      const map: Record<string, SpeechErrorCode> = {
        'not-allowed': 'permission-denied',
        'service-not-allowed': 'permission-denied',
        'no-speech': 'no-speech',
        'audio-capture': 'audio-capture',
        network: 'network',
        aborted: 'aborted',
      };
      const code = map[event.error] ?? 'unknown';
      const messages: Record<SpeechErrorCode, string> = {
        'permission-denied':
          'Microphone permission denied. Allow microphone access or type/dictate in the command input.',
        'no-speech': 'I did not hear anything. Please repeat your command.',
        'audio-capture': 'Could not capture audio from your microphone.',
        network:
          'Speech recognition network error. Check connectivity or use the keyboard/Wispr Flow command input.',
        timeout: 'Listening timed out.',
        aborted: 'Listening was stopped.',
        unsupported: 'Speech recognition is not supported in this browser.',
        unknown: `Speech recognition error (${event.error}). Please try again.`,
      };
      callbacks.onError({ code, message: messages[code] });
    };

    recognition.onend = () => {
      this.clearTimer();
      this.recognition = null;
      callbacks.onEnd();
    };

    try {
      recognition.start();
    } catch {
      this.clearTimer();
      callbacks.onError({
        code: 'unknown',
        message: 'Unable to start speech recognition. Please try again.',
      });
    }
  }

  public stop(): void {
    this.clearTimer();
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
  }
}
