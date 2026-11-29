import { useEffect, useRef } from 'react';
import type { AccessibilitySettings, SensorySettings } from '../types/spatial';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  sensory: SensorySettings;
  onChangeSensory: (next: SensorySettings) => void;
  a11y: AccessibilitySettings;
  onChangeA11y: (next: AccessibilitySettings) => void;
}

export function SettingsDialog({
  open,
  onClose,
  sensory,
  onChangeSensory,
  a11y,
  onChangeA11y,
}: SettingsDialogProps) {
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
        aria-labelledby="settings-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 id="settings-dialog-title" style={{ margin: 0 }}>
            Audio &amp; Accessibility Settings
          </h2>
          <button ref={closeRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="settings-grid">
          <div className="field-group">
            <label htmlFor="s-volume">Volume ({Math.round(sensory.volume * 100)}%)</label>
            <input
              id="s-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={sensory.volume}
              onChange={(e) => onChangeSensory({ ...sensory, volume: Number(e.target.value) })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="s-rate">Speech Rate ({sensory.speechRate.toFixed(1)}x)</label>
            <input
              id="s-rate"
              type="range"
              min="0.6"
              max="1.8"
              step="0.1"
              value={sensory.speechRate}
              onChange={(e) => onChangeSensory({ ...sensory, speechRate: Number(e.target.value) })}
            />
          </div>

          <div className="field-group">
            <label htmlFor="s-intensity">
              Audio Cue Intensity ({Math.round(sensory.audioIntensity * 100)}%)
            </label>
            <input
              id="s-intensity"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={sensory.audioIntensity}
              onChange={(e) =>
                onChangeSensory({ ...sensory, audioIntensity: Number(e.target.value) })
              }
            />
          </div>

          <div className="field-group">
            <label htmlFor="s-speed">
              Exploration Speed ({sensory.explorationSpeed.toFixed(1)}x)
            </label>
            <input
              id="s-speed"
              type="range"
              min="0.5"
              max="2.0"
              step="0.25"
              value={sensory.explorationSpeed}
              onChange={(e) =>
                onChangeSensory({ ...sensory, explorationSpeed: Number(e.target.value) })
              }
            />
          </div>

          <div className="field-group">
            <label htmlFor="s-text-scale">Text Size</label>
            <select
              id="s-text-scale"
              className="select-input"
              value={a11y.textScale}
              onChange={(e) =>
                onChangeA11y({
                  ...a11y,
                  textScale: Number(e.target.value) as 100 | 125 | 150 | 175,
                })
              }
            >
              <option value={100}>100%</option>
              <option value={125}>125%</option>
              <option value={150}>150%</option>
              <option value={175}>175%</option>
            </select>
          </div>
        </div>

        <div className="row-wrap" style={{ marginTop: '1rem' }}>
          <label className="row-wrap">
            <input
              type="checkbox"
              checked={sensory.monoMode}
              onChange={(e) => onChangeSensory({ ...sensory, monoMode: e.target.checked })}
            />
            Mono Audio Mode
          </label>

          <label className="row-wrap">
            <input
              type="checkbox"
              checked={sensory.screenReaderMode}
              onChange={(e) =>
                onChangeSensory({ ...sensory, screenReaderMode: e.target.checked })
              }
            />
            Screen Reader Mode (No Duplicate Speech)
          </label>

          <label className="row-wrap">
            <input
              type="checkbox"
              checked={sensory.vibrationEnabled}
              onChange={(e) =>
                onChangeSensory({ ...sensory, vibrationEnabled: e.target.checked })
              }
            />
            Optional Vibration
          </label>

          <label className="row-wrap">
            <input
              type="checkbox"
              checked={a11y.highContrast}
              onChange={(e) => onChangeA11y({ ...a11y, highContrast: e.target.checked })}
            />
            High Contrast
          </label>

          <label className="row-wrap">
            <input
              type="checkbox"
              checked={a11y.reducedMotion}
              onChange={(e) => onChangeA11y({ ...a11y, reducedMotion: e.target.checked })}
            />
            Reduced Motion
          </label>
        </div>

        <p className="meta-line" style={{ marginTop: '0.85rem' }}>
          Note: Mobile vibration support varies by browser and hardware and cannot reproduce detailed
          tactile surfaces. SPARSHA explores 2D normalized spatial scenes and does not claim physical
          depth perception.
        </p>
      </div>
    </div>
  );
}
