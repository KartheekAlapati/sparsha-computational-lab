import type { NormalizedPoint, SensoryCue, SensorySettings } from '../types/spatial';

export function mapHorizontalToPan(x: number, monoMode: boolean): number {
  if (monoMode) return 0;
  const clamped = Math.max(0, Math.min(1, x));
  return Number(((clamped * 2 - 1) * 0.85).toFixed(3));
}

export function mapVerticalToPitch(y: number): number {
  const clamped = Math.max(0, Math.min(1, y));
  // Top (y=0) -> 620 Hz; Bottom (y=1) -> 220 Hz
  return Math.round(620 - clamped * 400);
}

class SpatialSensoryEngine {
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

  public playCue(cue: SensoryCue, settings: SensorySettings): void {
    const level = Math.max(0, Math.min(1, settings.volume * settings.audioIntensity * 0.25));
    const pan = mapHorizontalToPitchAndPan(cue.point, settings.monoMode).pan;
    const pitch = mapVerticalToPitch(cue.point.y);
    const speedFactor = 1 / Math.max(0.5, Math.min(2.0, settings.explorationSpeed));

    if (settings.vibrationEnabled && cue.vibrateMs && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(cue.vibrateMs);
      } catch {
        // Ignore on unsupported devices
      }
    }

    if (level <= 0) return;

    switch (cue.kind) {
      case 'enter-object':
        this.playTone(pitch, 0.1 * speedFactor, 0, pan, level, 'sine');
        this.playTone(Math.min(760, pitch * 1.25), 0.14 * speedFactor, 0.09 * speedFactor, pan, level, 'sine');
        break;
      case 'exit-object':
        this.playTone(pitch, 0.08 * speedFactor, 0, pan, level * 0.75, 'sine');
        this.playTone(Math.max(180, pitch * 0.78), 0.11 * speedFactor, 0.08 * speedFactor, pan, level * 0.75, 'sine');
        break;
      case 'boundary-step':
        this.playTone(pitch, 0.07 * speedFactor, 0, pan, level * 0.85, 'triangle');
        break;
      case 'corner':
        this.playTone(Math.min(820, pitch * 1.35), 0.05 * speedFactor, 0, pan, level, 'square');
        this.playTone(Math.min(820, pitch * 1.35), 0.06 * speedFactor, 0.07 * speedFactor, pan, level, 'triangle');
        break;
      case 'direction':
        this.playTone(pitch, 0.11 * speedFactor, 0, pan, level * 0.9, 'sine');
        break;
      case 'discovery-success':
        this.playTone(523.25, 0.11, 0, pan, level, 'sine');
        this.playTone(659.25, 0.11, 0.1, pan, level, 'sine');
        this.playTone(783.99, 0.22, 0.2, pan, level, 'sine');
        break;
      case 'clarification':
        this.playTone(230, 0.12, 0, 0, level * 0.8, 'sine');
        this.playTone(195, 0.15, 0.13, 0, level * 0.8, 'sine');
        break;
      case 'position':
        this.playTone(pitch, 0.09 * speedFactor, 0, pan, level * 0.75, 'sine');
        break;
    }
  }

  public pauseSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public speak(text: string, settings: SensorySettings): void {
    if (settings.screenReaderMode) {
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
      utterance.lang = 'en-IN';
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors in headless environments
    }
  }
}

function mapHorizontalToPitchAndPan(point: NormalizedPoint, monoMode: boolean) {
  return {
    pan: mapHorizontalToPan(point.x, monoMode),
    pitch: mapVerticalToPitch(point.y),
  };
}

export const sensoryEngine = new SpatialSensoryEngine();
