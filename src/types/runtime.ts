export type LabType = 'bst' | 'sorting' | 'linked-list';

export type LanguageMode = 'en-IN' | 'te-IN' | 'te-en';

export type VoiceState =
  | 'Idle'
  | 'Listening'
  | 'Processing'
  | 'Clarification'
  | 'Confirmation'
  | 'Execution'
  | 'Feedback';

export type AudioCueType =
  | 'left'
  | 'right'
  | 'compare'
  | 'swap'
  | 'found'
  | 'invalid'
  | 'confirm'
  | 'step'
  | 'value';

export interface AudioCueDescriptor {
  type: AudioCueType;
  value?: number;
  minValue?: number;
  maxValue?: number;
  description: string;
}

export interface ExecutionEvent<TState = unknown> {
  stepNumber: number;
  operationType: string;
  previousState: TState;
  updatedState: TState;
  affectedElements: string[];
  spokenExplanation: string;
  audioCue: AudioCueDescriptor;
  timestamp: number;
}

export interface AudioSettings {
  volume: number; // 0 to 1
  speechRate: number; // 0.6 to 1.8
  cueIntensity: number; // 0 to 1
  monoMode: boolean;
  screenReaderMode: boolean; // avoids duplicate speechSynthesis when user relies on SR live region
}

export interface AccessibilitySettings {
  eyesFreeMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  textScale: 100 | 125 | 150 | 175;
}
