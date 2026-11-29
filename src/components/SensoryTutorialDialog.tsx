import { useEffect, useRef } from 'react';
import { sensoryEngine } from '../audio/sensoryEngine';
import type { SensoryCue, SensorySettings } from '../types/spatial';

interface SensoryTutorialDialogProps {
  open: boolean;
  onClose: () => void;
  settings: SensorySettings;
}

const CALIBRATION_CUES: { title: string; cue: SensoryCue }[] = [
  {
    title: '1. Left-Side Position (Stereo Left Pan)',
    cue: {
      kind: 'direction',
      point: { x: 0.12, y: 0.5 },
      description: 'Left position: panned to the left ear (or centered in mono mode) at middle pitch.',
      vibrateMs: [20],
    },
  },
  {
    title: '2. Right-Side Position (Stereo Right Pan)',
    cue: {
      kind: 'direction',
      point: { x: 0.88, y: 0.5 },
      description: 'Right position: panned to the right ear (or centered in mono mode) at middle pitch.',
      vibrateMs: [20],
    },
  },
  {
    title: '3. Upper vs. Lower Pitch (Vertical Position)',
    cue: {
      kind: 'position',
      point: { x: 0.5, y: 0.12 },
      description: 'Upper region: higher objects map to higher pitch (up to 620 Hz); lower objects map down to 220 Hz.',
    },
  },
  {
    title: '4. Object Entry & Exit',
    cue: {
      kind: 'enter-object',
      point: { x: 0.5, y: 0.5 },
      description: 'Object entry: rising two-note chime when your cursor enters an object boundary.',
      vibrateMs: [25, 20, 25],
    },
  },
  {
    title: '5. Corner Detection',
    cue: {
      kind: 'corner',
      point: { x: 0.65, y: 0.35 },
      description: 'Corner cue: crisp double pulse indicating a geometric vertex or corner while tracing an outline.',
      vibrateMs: [40, 20, 40],
    },
  },
];

export function SensoryTutorialDialog({ open, onClose, settings }: SensoryTutorialDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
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
        aria-labelledby="calibration-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-wrap" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <h2 id="calibration-title" style={{ margin: 0 }}>
            Guided Sensory Calibration
          </h2>
          <button ref={closeRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="meta-line" style={{ marginBottom: '1rem' }}>
          Every meaningful sound has a spoken and text equivalent. Play each cue below to calibrate
          horizontal panning and vertical pitch before exploring.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {CALIBRATION_CUES.map((item) => (
            <div key={item.title} className="transcript-box">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <strong>{item.title}</strong>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    sensoryEngine.playCue(item.cue, settings);
                    sensoryEngine.speak(item.cue.description, settings);
                  }}
                >
                  Play Cue
                </button>
              </div>
              <p className="meta-line">{item.cue.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
