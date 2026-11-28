import { useEffect, useRef } from 'react';
import { sensoryEngine } from '../audio/sensoryEngine';
import type { AudioCueDescriptor, AudioSettings, LanguageMode } from '../types/runtime';

interface SensoryTutorialDialogProps {
  open: boolean;
  onClose: () => void;
  audioSettings: AudioSettings;
  language: LanguageMode;
}

const TUTORIAL_CUES: { label: string; cue: AudioCueDescriptor }[] = [
  {
    label: '1. Left Movement (Left-Channel Cue)',
    cue: {
      type: 'left',
      value: 30,
      minValue: 10,
      maxValue: 90,
      description: 'Left movement: panned to the left channel (or centered in mono mode) with a descending tone.',
    },
  },
  {
    label: '2. Right Movement (Right-Channel Cue)',
    cue: {
      type: 'right',
      value: 70,
      minValue: 10,
      maxValue: 90,
      description: 'Right movement: panned to the right channel (or centered in mono mode) with an ascending tone.',
    },
  },
  {
    label: '3. Comparison (Two Short Tones)',
    cue: {
      type: 'compare',
      description: 'Comparison: two short neutral tones indicating two values are being compared.',
    },
  },
  {
    label: '4. Swap Transition',
    cue: {
      type: 'swap',
      description: 'Swap: a three-note transition indicating two elements exchanged positions.',
    },
  },
  {
    label: '5. Found Target / Success',
    cue: {
      type: 'found',
      description: 'Found target: a rising three-note confirmation chime.',
    },
  },
  {
    label: '6. Invalid Operation / Incorrect Prediction',
    cue: {
      type: 'invalid',
      description: 'Invalid operation: a gentle low double warning tone.',
    },
  },
  {
    label: '7. Numerical Magnitude (Bounded Pitch: Low vs High)',
    cue: {
      type: 'value',
      value: 80,
      minValue: 10,
      maxValue: 90,
      description: 'Numerical magnitude: higher numbers map to higher pitches within a safe 220 Hz to 660 Hz range.',
    },
  },
];

export function SensoryTutorialDialog({
  open,
  onClose,
  audioSettings,
  language,
}: SensoryTutorialDialogProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="dialog-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 id="tutorial-dialog-title" style={{ margin: 0 }}>
            Guided Sensory Audio Tutorial
          </h2>
          <button ref={closeBtnRef} type="button" className="btn" onClick={onClose}>
            Close Tutorial
          </button>
        </div>
        <p>
          Activate any button below to hear the Web Audio cue along with its spoken description.
          Every cue always has a text and spoken equivalent.
        </p>
        <div className="stack">
          {TUTORIAL_CUES.map((item) => (
            <div key={item.label} className="history-item">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <strong>{item.label}</strong>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    sensoryEngine.playCue(item.cue, audioSettings);
                    sensoryEngine.speak(item.cue.description, audioSettings, language);
                  }}
                >
                  Play Cue
                </button>
              </div>
              <p style={{ margin: '0.35rem 0 0' }}>{item.cue.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
