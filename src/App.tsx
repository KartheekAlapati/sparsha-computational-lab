import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sensoryEngine } from './audio/sensoryEngine';
import { AlgorithmVisualizer } from './components/AlgorithmVisualizer';
import { HelpCommandsDialog } from './components/HelpCommandsDialog';
import { SensoryTutorialDialog } from './components/SensoryTutorialDialog';
import { getCurrentState } from './engine/history';
import {
  createInitialRuntimeState,
  dispatchRuntimeCommand,
  getActiveCursor,
  getActiveEvents,
  type LabRuntimeState,
} from './runtime/labController';
import {
  BrowserSpeechRecognitionProvider,
  type SpeechRecognitionErrorPayload,
} from './speech/speechProvider';
import type {
  AccessibilitySettings,
  AudioSettings,
  LanguageMode,
} from './types/runtime';

export function App() {
  const [runtime, setRuntime] = useState<LabRuntimeState>(() => createInitialRuntimeState());
  const [language, setLanguage] = useState<LanguageMode>('en-IN');
  const [commandInput, setCommandInput] = useState('');
  const [micConfidence, setMicConfidence] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    volume: 0.85,
    speechRate: 1.0,
    cueIntensity: 0.85,
    monoMode: false,
    screenReaderMode: false,
  });

  const [a11ySettings, setA11ySettings] = useState<AccessibilitySettings>({
    eyesFreeMode: false,
    highContrast: false,
    reducedMotion: false,
    textScale: 100,
  });

  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const speechProvider = useMemo(() => new BrowserSpeechRecognitionProvider(), []);
  const speechSupported = useMemo(() => speechProvider.isSupported(), [speechProvider]);

  useEffect(() => {
    document.documentElement.setAttribute('data-high-contrast', String(a11ySettings.highContrast));
    document.documentElement.setAttribute('data-reduced-motion', String(a11ySettings.reducedMotion));
    document.documentElement.setAttribute('data-text-scale', String(a11ySettings.textScale));
    document.documentElement.lang = language === 'te-IN' ? 'te' : 'en';
  }, [a11ySettings, language]);

  const runCommand = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      setMicError(null);
      setRuntime((prev) => {
        const outcome = dispatchRuntimeCommand(prev, trimmed);
        if (outcome.shouldPauseSpeechOnly) {
          sensoryEngine.pauseSpeech();
        } else {
          if (outcome.cue) {
            sensoryEngine.playCue(outcome.cue, audioSettings);
          }
          sensoryEngine.speak(outcome.spoken, audioSettings, language);
        }
        if (outcome.suggestKeyboardFallback) {
          window.setTimeout(() => commandInputRef.current?.focus(), 50);
        }
        return outcome.state;
      });
    },
    [audioSettings, language]
  );

  const handleToggleMic = useCallback(async () => {
    if (runtime.voiceState === 'Listening') {
      speechProvider.stop();
      setRuntime((prev) => ({ ...prev, voiceState: 'Idle' }));
      return;
    }

    // Pause speech output before activating microphone recognition
    sensoryEngine.pauseSpeech();
    setMicError(null);
    setMicConfidence(null);

    await speechProvider.start(language, {
      onStart: () => {
        setRuntime((prev) => ({ ...prev, voiceState: 'Listening' }));
      },
      onResult: (payload) => {
        setMicConfidence(payload.confidence);
        setRuntime((prev) => ({ ...prev, voiceState: 'Processing' }));
        runCommand(payload.transcript);
      },
      onError: (err: SpeechRecognitionErrorPayload) => {
        setMicError(err.message);
        setRuntime((prev) => {
          const failures = prev.consecutiveFailures + 1;
          const msg =
            failures >= 2
              ? `${err.message} Focusing the accessible command input for keyboard or Wispr Flow.`
              : err.message;
          sensoryEngine.playCue(
            { type: 'invalid', description: 'Warning tone: speech recognition error.' },
            audioSettings
          );
          sensoryEngine.speak(msg, audioSettings, language);
          if (failures >= 2) {
            window.setTimeout(() => commandInputRef.current?.focus(), 50);
          }
          return {
            ...prev,
            voiceState: 'Clarification',
            consecutiveFailures: failures,
            lastFeedback: msg,
          };
        });
      },
      onEnd: () => {
        setRuntime((prev) =>
          prev.voiceState === 'Listening' ? { ...prev, voiceState: 'Idle' } : prev
        );
      },
    });
  }, [audioSettings, language, runCommand, runtime.voiceState, speechProvider]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        void handleToggleMic();
      } else if (key === 'r') {
        e.preventDefault();
        runCommand('repeat');
      } else if (key === 'n') {
        e.preventDefault();
        runCommand('next step');
      } else if (key === 'z') {
        e.preventDefault();
        runCommand('undo');
      } else if (key === 'y') {
        e.preventDefault();
        runCommand('redo');
      } else if (key === 'e') {
        e.preventDefault();
        setA11ySettings((prev) => ({ ...prev, eyesFreeMode: !prev.eyesFreeMode }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleMic, runCommand]);

  const bstState = getCurrentState(runtime.bstTimeline);
  const sortingState = getCurrentState(runtime.sortingTimeline);
  const linkedListState = getCurrentState(runtime.linkedListTimeline);
  const events = getActiveEvents(runtime);
  const cursor = getActiveCursor(runtime);

  return (
    <div className="app-shell">
      <a href="#main-workspace" className="skip-link">
        Skip to main laboratory workspace
      </a>

      <header className="lab-header">
        <div className="lab-brand">
          <h1>SPARSHA</h1>
          <p>Eyes-Free Computational Laboratory &middot; Deterministic Voice-First CS Learning</p>
        </div>

        <div className="header-actions">
          <label htmlFor="language-select" className="sr-only">
            Voice Language
          </label>
          <select
            id="language-select"
            className="select-control"
            aria-label="Voice recognition and feedback language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageMode)}
          >
            <option value="en-IN">Indian English (en-IN)</option>
            <option value="te-en">Telugu-English Mixed</option>
            <option value="te-IN">Telugu (te-IN)</option>
          </select>

          <button
            type="button"
            className={`btn ${a11ySettings.eyesFreeMode ? 'btn-active' : ''}`}
            aria-pressed={a11ySettings.eyesFreeMode}
            onClick={() =>
              setA11ySettings((prev) => ({ ...prev, eyesFreeMode: !prev.eyesFreeMode }))
            }
          >
            {a11ySettings.eyesFreeMode ? 'Eyes-Free: ON' : 'Eyes-Free Mode'}
          </button>

          <button type="button" className="btn" onClick={() => setTutorialOpen(true)}>
            Sensory Tutorial
          </button>

          <button type="button" className="btn" onClick={() => setHelpOpen(true)}>
            Help &amp; Commands
          </button>
        </div>
      </header>

      <nav className="panel" aria-label="Laboratory Selection">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="nav-tabs" role="tablist" aria-label="Computational Laboratories">
            <button
              type="button"
              role="tab"
              aria-selected={runtime.activeLab === 'bst'}
              className={`btn ${runtime.activeLab === 'bst' ? 'btn-active' : ''}`}
              onClick={() => runCommand('open tree laboratory')}
            >
              Binary Search Tree Lab
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={runtime.activeLab === 'sorting'}
              className={`btn ${runtime.activeLab === 'sorting' ? 'btn-active' : ''}`}
              onClick={() => runCommand('open sorting laboratory')}
            >
              Sorting Lab
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={runtime.activeLab === 'linked-list'}
              className={`btn ${runtime.activeLab === 'linked-list' ? 'btn-active' : ''}`}
              onClick={() => runCommand('open linked list laboratory')}
            >
              Linked List Lab
            </button>
          </div>
          <span className="badge" aria-label={`Voice state: ${runtime.voiceState}`}>
            State: {runtime.voiceState}
          </span>
        </div>
      </nav>

      <main id="main-workspace" className="workspace-grid">
        <div className="stack">
          <section className="panel" aria-label="Voice and Command Controls">
            <h2>Voice &amp; Dictation Command Console</h2>

            <div className="status-banner" role="status" aria-live="polite" aria-atomic="true">
              <div className="status-meta">
                <span>Step: {cursor}</span>
                {runtime.lastTranscript && (
                  <span>Recognized input: &ldquo;{runtime.lastTranscript}&rdquo;</span>
                )}
                {runtime.lastInterpretedCommand && (
                  <span>Interpreted command: {runtime.lastInterpretedCommand}</span>
                )}
                {micConfidence !== null && (
                  <span>Provider confidence: {Math.round(micConfidence * 100)}%</span>
                )}
              </div>
              <p style={{ margin: 0, fontWeight: 600 }}>{runtime.lastFeedback}</p>
              {runtime.lastCue && (
                <p className="disclosure-note">Audio cue: {runtime.lastCue.description}</p>
              )}
              {micError && (
                <p className="disclosure-note" style={{ color: 'var(--danger)' }}>
                  Microphone notice: {micError}
                </p>
              )}
            </div>

            {runtime.pendingConfirmation && (
              <div
                className="status-banner"
                style={{ marginTop: '0.75rem', borderLeftColor: 'var(--warning)' }}
                role="region"
                aria-label="Pending Confirmation"
              >
                <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>
                  {runtime.pendingConfirmation.prompt}
                </p>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => runCommand('confirm')}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => runCommand('cancel')}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="row-wrap" style={{ marginTop: '0.75rem' }}>
              <button
                type="button"
                className={`btn ${runtime.voiceState === 'Listening' ? 'btn-active' : 'btn-primary'}`}
                onClick={() => void handleToggleMic()}
                aria-pressed={runtime.voiceState === 'Listening'}
              >
                {runtime.voiceState === 'Listening' ? 'Stop Listening (Alt+M)' : 'Speak Command (Alt+M)'}
              </button>
              <button type="button" className="btn" onClick={() => runCommand('repeat')}>
                Repeat (Alt+R)
              </button>
              <button type="button" className="btn" onClick={() => runCommand('pause')}>
                Pause Speech
              </button>
              <button type="button" className="btn" onClick={() => runCommand('next step')}>
                Next Step (Alt+N)
              </button>
              <button type="button" className="btn" onClick={() => runCommand('undo')}>
                Undo (Alt+Z)
              </button>
              <button type="button" className="btn" onClick={() => runCommand('redo')}>
                Redo (Alt+Y)
              </button>
              <button type="button" className="btn" onClick={() => runCommand('restart')}>
                Restart
              </button>
            </div>

            <form
              className="command-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!commandInput.trim()) return;
                runCommand(commandInput);
                setCommandInput('');
              }}
            >
              <label htmlFor="accessible-command-input" className="sr-only">
                Accessible Command Input (Keyboard or Wispr Flow Dictation)
              </label>
              <input
                ref={commandInputRef}
                id="accessible-command-input"
                type="text"
                className="command-input"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="Type or dictate via Wispr Flow (e.g., Search for forty, one step at a time)"
              />
              <button type="submit" className="btn btn-primary">
                Run Command
              </button>
            </form>

            <p className="disclosure-note">
              {speechSupported
                ? speechProvider.limitationsDisclosure
                : 'Browser Web Speech API is not supported in this browser. Use the accessible command input above with your keyboard or Wispr Flow.'}
            </p>
          </section>

          <AlgorithmVisualizer
            activeLab={runtime.activeLab}
            bstState={bstState}
            sortingState={sortingState}
            linkedListState={linkedListState}
            eyesFreeMode={a11ySettings.eyesFreeMode}
          />
        </div>

        <div className="stack">
          <section className="panel" aria-label="Current Execution State">
            <h2>Current Execution State</h2>
            {runtime.activeLab === 'bst' && (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <div>
                  <strong>Root:</strong>{' '}
                  {bstState.rootId ? bstState.nodes[bstState.rootId]?.value : 'Empty'}
                </div>
                <div>
                  <strong>Current Node:</strong>{' '}
                  {bstState.currentId ? bstState.nodes[bstState.currentId]?.value : 'None'}
                </div>
                <div>
                  <strong>Total Nodes:</strong> {Object.keys(bstState.nodes).length}
                </div>
                {bstState.searchSession && (
                  <div className="history-item">
                    <div>
                      <strong>Search Target:</strong> {bstState.searchSession.target} (
                      {bstState.searchSession.status})
                    </div>
                    <div>
                      <strong>Path:</strong> {bstState.searchSession.path.join(' → ')}
                    </div>
                    <div>
                      <strong>Comparisons:</strong> {bstState.searchSession.comparisons}
                    </div>
                  </div>
                )}
                {bstState.traversalResult && (
                  <div>
                    <strong>{bstState.traversalResult.order} traversal:</strong>{' '}
                    {bstState.traversalResult.values.join(', ')}
                  </div>
                )}
              </div>
            )}

            {runtime.activeLab === 'sorting' && (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <div>
                  <strong>Algorithm:</strong> {sortingState.algorithm} sort
                </div>
                <div>
                  <strong>Array:</strong>{' '}
                  {sortingState.array.length > 0 ? sortingState.array.join(', ') : 'Empty'}
                </div>
                <div>
                  <strong>Phase:</strong> {sortingState.phase}
                </div>
                <div>
                  <strong>Comparisons:</strong> {sortingState.comparisons} &middot;{' '}
                  <strong>Swaps:</strong> {sortingState.swaps}
                </div>
              </div>
            )}

            {runtime.activeLab === 'linked-list' && (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <div>
                  <strong>Length:</strong> {linkedListState.length}
                </div>
                <div>
                  <strong>Head:</strong>{' '}
                  {linkedListState.headId ? linkedListState.nodes[linkedListState.headId]?.value : 'null'}
                </div>
                <div>
                  <strong>Current Pointer:</strong>{' '}
                  {linkedListState.currentId
                    ? linkedListState.nodes[linkedListState.currentId]?.value
                    : 'null'}
                </div>
                <div>
                  <strong>Tail:</strong>{' '}
                  {linkedListState.tailId ? linkedListState.nodes[linkedListState.tailId]?.value : 'null'}
                </div>
              </div>
            )}
          </section>

          <section className="panel" aria-label="Audio and Accessibility Settings">
            <h2>Audio &amp; Accessibility Settings</h2>
            <div className="settings-grid">
              <div className="field-group">
                <label htmlFor="volume-range">
                  Volume ({Math.round(audioSettings.volume * 100)}%)
                </label>
                <input
                  id="volume-range"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={audioSettings.volume}
                  onChange={(e) =>
                    setAudioSettings((p) => ({ ...p, volume: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="rate-range">
                  Speech Rate ({audioSettings.speechRate.toFixed(1)}x)
                </label>
                <input
                  id="rate-range"
                  type="range"
                  min="0.6"
                  max="1.8"
                  step="0.1"
                  value={audioSettings.speechRate}
                  onChange={(e) =>
                    setAudioSettings((p) => ({ ...p, speechRate: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="cue-range">
                  Audio Cue Intensity ({Math.round(audioSettings.cueIntensity * 100)}%)
                </label>
                <input
                  id="cue-range"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={audioSettings.cueIntensity}
                  onChange={(e) =>
                    setAudioSettings((p) => ({ ...p, cueIntensity: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="text-scale-select">Text Scale</label>
                <select
                  id="text-scale-select"
                  className="select-control"
                  value={a11ySettings.textScale}
                  onChange={(e) =>
                    setA11ySettings((p) => ({
                      ...p,
                      textScale: Number(e.target.value) as 100 | 125 | 150 | 175,
                    }))
                  }
                >
                  <option value={100}>100%</option>
                  <option value={125}>125%</option>
                  <option value={150}>150%</option>
                  <option value={175}>175%</option>
                </select>
              </div>
            </div>

            <div className="row-wrap" style={{ marginTop: '0.75rem' }}>
              <label className="row-wrap">
                <input
                  type="checkbox"
                  checked={audioSettings.monoMode}
                  onChange={(e) =>
                    setAudioSettings((p) => ({ ...p, monoMode: e.target.checked }))
                  }
                />
                Mono Audio Mode
              </label>

              <label className="row-wrap">
                <input
                  type="checkbox"
                  checked={audioSettings.screenReaderMode}
                  onChange={(e) =>
                    setAudioSettings((p) => ({ ...p, screenReaderMode: e.target.checked }))
                  }
                />
                Screen Reader Mode (No Duplicate Speech)
              </label>

              <label className="row-wrap">
                <input
                  type="checkbox"
                  checked={a11ySettings.highContrast}
                  onChange={(e) =>
                    setA11ySettings((p) => ({ ...p, highContrast: e.target.checked }))
                  }
                />
                High Contrast
              </label>

              <label className="row-wrap">
                <input
                  type="checkbox"
                  checked={a11ySettings.reducedMotion}
                  onChange={(e) =>
                    setA11ySettings((p) => ({ ...p, reducedMotion: e.target.checked }))
                  }
                />
                Reduced Motion
              </label>
            </div>
          </section>

          <section className="panel" aria-label="Experiment History">
            <h2>Experiment History ({events.length} steps)</h2>
            {events.length === 0 ? (
              <p>No execution steps recorded yet in this laboratory.</p>
            ) : (
              <ol className="history-list">
                {events.map((ev) => (
                  <li
                    key={`${ev.stepNumber}-${ev.operationType}`}
                    className={`history-item ${ev.stepNumber === cursor ? 'history-item-active' : ''}`}
                  >
                    <div>
                      <strong>Step {ev.stepNumber}:</strong>{' '}
                      <span className="badge">{ev.operationType}</span>
                    </div>
                    <p style={{ margin: '0.25rem 0 0' }}>{ev.spokenExplanation}</p>
                    <p className="disclosure-note">Cue: {ev.audioCue.description}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </main>

      <SensoryTutorialDialog
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        audioSettings={audioSettings}
        language={language}
      />
      <HelpCommandsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

export default App;
