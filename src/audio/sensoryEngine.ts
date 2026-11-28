import type { AudioCueDescriptor, AudioSettings, LanguageMode } from '../types/runtime';

export function mapValueToFrequency(
  value?: number,
  minValue = 0,
  maxValue = 100
): number {
  if (value === undefined || Number.isNaN(value)) {
    return 440;
  }
  const span = maxValue - minValue;
  if (span <= 0) {
    return 440;
  }
  const ratio = Math.max(0, Math.min(1, (value - minValue) / span));
  return Math.round(220 + ratio * 440); // Bounded 220 Hz to 660 Hz
}

class SensoryEngine {
  private ctx: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    delaySec: number,
    pan: number,
    gainLevel: number,
    type: OscillatorType = 'sine'
  ): void {
    const ctx = this.getAudioContext();
    if (!ctx || gainLevel <= 0) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(ctx.destination);
    }

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playCue(cue: AudioCueDescriptor, settings: AudioSettings): void {
    const level = Math.max(0, Math.min(1, settings.volume * settings.cueIntensity * 0.25));
    if (level <= 0) return;

    const panLeft = settings.monoMode ? 0 : -0.85;
    const panRight = settings.monoMode ? 0 : 0.85;
    const baseFreq = mapValueToFrequency(cue.value, cue.minValue, cue.maxValue);

    switch (cue.type) {
      case 'left':
        this.playTone(baseFreq, 0.12, 0, panLeft, level, 'sine');
        this.playTone(Math.max(180, baseFreq * 0.82), 0.14, 0.11, panLeft, level, 'sine');
        break;
      case 'right':
        this.playTone(baseFreq, 0.12, 0, panRight, level, 'sine');
        this.playTone(Math.min(880, baseFreq * 1.22), 0.14, 0.11, panRight, level, 'sine');
        break;
      case 'compare':
        this.playTone(392, 0.08, 0, 0, level * 0.9, 'triangle');
        this.playTone(440, 0.08, 0.1, 0, level * 0.9, 'triangle');
        break;
      case 'swap':
        this.playTone(330, 0.1, 0, panLeft, level, 'triangle');
        this.playTone(494, 0.12, 0.09, panRight, level, 'triangle');
        this.playTone(392, 0.1, 0.2, 0, level * 0.8, 'sine');
        break;
      case 'found':
        this.playTone(523.25, 0.11, 0, 0, level, 'sine');
        this.playTone(659.25, 0.11, 0.1, 0, level, 'sine');
        this.playTone(783.99, 0.2, 0.2, 0, level, 'sine');
        break;
      case 'invalid':
        this.playTone(220, 0.12, 0, 0, level * 0.85, 'sine');
        this.playTone(185, 0.16, 0.14, 0, level * 0.85, 'sine');
        break;
      case 'confirm':
        this.playTone(440, 0.09, 0, 0, level * 0.85, 'sine');
        this.playTone(554.37, 0.13, 0.09, 0, level * 0.85, 'sine');
        break;
      case 'step':
        this.playTone(440, 0.09, 0, 0, level * 0.75, 'sine');
        break;
      case 'value':
        this.playTone(baseFreq, 0.18, 0, 0, level * 0.9, 'sine');
        break;
    }
  }

  public pauseSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public speak(text: string, settings: AudioSettings, language: LanguageMode): void {
    if (settings.screenReaderMode) {
      // Screen-reader mode relies on ARIA live regions to prevent duplicate speech.
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.volume = Math.max(0, Math.min(1, settings.volume));
      utterance.rate = Math.max(0.6, Math.min(1.8, settings.speechRate));
      utterance.lang = language === 'te-IN' ? 'te-IN' : 'en-IN';
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors in headless/restricted environments
    }
  }
}

export const sensoryEngine = new SensoryEngine();
