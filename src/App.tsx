import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sensoryEngine } from './audio/sensoryEngine';
import { SensoryTutorialDialog } from './components/SensoryTutorialDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { SpatialCanvas } from './components/SpatialCanvas';
import {
  createInitialExplorationState,
  dispatchSpatialCommand,
  moveCursorToPoint,
  switchScene,
  type ExplorationOutcome,
  type ExplorationState,
} from './runtime/explorationController';
import { EXAMPLE_SCENES } from './spatial/scenes';
import {
  BrowserSpeechRecognitionProvider,
  type SpeechRecognitionErrorPayload,
} from './speech/speechProvider';
import type {
  AccessibilitySettings,
  ExperienceMode,
  NormalizedPoint,
  SensorySettings,
} from './types/spatial';

export function App() {
  const [state, setState] = useState<ExplorationState>(() => createInitialExplorationState());
  const [commandInput, setCommandInput] = useState('');
  const [micNotice, setMicNotice] = useState<string | null>(null);

  const [sensory, setSensory] = useState<SensorySettings>({
    volume: 0.85,
    speechRate: 1.0,
    audioIntensity: 0.85,
    explorationSpeed: 1.0,
    monoMode: false,
    vibrationEnabled: false,
    screenReaderMode: false,
  });

  const [a11y, setA11y] = useState<AccessibilitySettings>({
    eyesFreeMode: false,
    highContrast: false,
    reducedMotion: false,
    textScale: 100,
  });

  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const speechProvider = useMemo(() => new BrowserSpeechRecognitionProvider(), []);

  useEffect(() => {
    document.documentElement.setAttribute('data-high-contrast', String(a11y.highContrast));
    document.documentElement.setAttribute('data-reduced-motion', String(a11y.reducedMotion));
    document.documentElement.setAttribute('data-text-scale', String(a11y.textScale));
  }, [a11y]);

  const applyOutcome = useCallback(
    (outcome: ExplorationOutcome) => {
      if (outcome.pauseSpeechOnly) {
        sensoryEngine.pauseSpeech();
      } else {
        if (outcome.cue) {
          sensoryEngine.playCue(outcome.cue, sensory);
        }
        sensoryEngine.speak(outcome.spoken, sensory);
      }
      if (outcome.suggestKeyboardInput) {
        window.setTimeout(() => commandInputRef.current?.focus(), 50);
      }
      return outcome.state;
    },
    [sensory]
  );

  const runCommand = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;
      setMicNotice(null);
      setState((prev) => applyOutcome(dispatchSpatialCommand(prev, trimmed)));
    },
    [applyOutcome]
  );

  // One opt-in session, alternating recognition and feedback. No hot microphone
  // while the app is speaking. A generation token invalidates cancelled turns.
  const sessionRef = useRef(0);
  const activeRef = useRef(false);
  const retryRef = useRef<number | null>(null);
  const [sessionActive, setSessionActive] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const sensoryRef = useRef(sensory);
  sensoryRef.current = sensory;
  const stopSession = useCallback(() => {
    activeRef.current = false;
    sessionRef.current += 1;
    if (retryRef.current !== null) window.clearTimeout(retryRef.current);
    retryRef.current = null;
    speechProvider.stop();
    sensoryEngine.pauseSpeech();
    setSessionActive(false);
    setState(prev => ({ ...prev, voiceState: 'Idle' }));
  }, [speechProvider]);

  const handleToggleMic = useCallback(() => {
    if (activeRef.current) { stopSession(); return; }
    const generation = ++sessionRef.current;
    activeRef.current = true;
    setSessionActive(true);
    setMicNotice(null);
    let failures = 0;
    const valid = () => activeRef.current && sessionRef.current === generation;
    // Await feedback and a short quiet interval before opening the next turn.
    // Bounded wait prevents automatic capture if speech synthesis gets stuck.
    const afterSpeech = (next: () => void) => {
      const deadline = Date.now() + 30000;
      const check = () => {
        if (!valid()) return;
        const tts = window.speechSynthesis;
        if (tts && (tts.speaking || tts.pending)) {
          if (Date.now() >= deadline) {
            stopSession();
            setMicNotice('Speech feedback did not finish. Start voice again when ready.');
            return;
          }
          retryRef.current = window.setTimeout(check, 100);
        } else {
          retryRef.current = window.setTimeout(() => { if (valid()) next(); }, 450);
        }
      };
      retryRef.current = window.setTimeout(check, 450);
    };
    const listen = () => {
      if (!valid()) return;
      let transcript: string | null = null;
      let error: SpeechRecognitionErrorPayload | null = null;
      void speechProvider.start('en-IN', {
        onStart: () => { if (valid()) setState(prev => ({ ...prev, voiceState: 'Listening' })); },
        onResult: payload => { if (valid() && payload.isFinal) transcript = payload.transcript; },
        onError: err => { if (valid()) error = err; },
        onEnd: () => {
          if (!valid()) return;
          if (transcript) {
            failures = 0;
            const command = transcript.trim();
            if (/^(?:please )?(?:stop(?: listening| voice(?: session)?)?|end (?:the )?(?:session|voice session)|pause(?: listening)?|quiet)[.!?]?$/i.test(command)) {
              stopSession();
              setMicNotice('Voice session ended. Start voice to resume.');
              sensoryEngine.speak('Voice session ended.', sensoryRef.current);
              return;
            }
            const outcome = dispatchSpatialCommand(stateRef.current, command);
            stateRef.current = outcome.state;
            setState(outcome.state);
            if (outcome.cue) sensoryEngine.playCue(outcome.cue, sensoryRef.current);
            if (outcome.pauseSpeechOnly || outcome.suggestKeyboardInput) {
              stopSession();
              if (outcome.suggestKeyboardInput) {
                setMicNotice(outcome.spoken);
                sensoryEngine.speak(outcome.spoken, sensoryRef.current);
                window.setTimeout(() => commandInputRef.current?.focus(), 50);
              }
              return;
            }
            sensoryEngine.speak(outcome.spoken, sensoryRef.current);
            afterSpeech(listen);
            return;
          }
          failures += 1;
          const message = error?.message ?? 'No command was recognized. Please repeat.';
          const retryable = error?.code === 'no-speech' || error?.code === 'timeout';
          if (!retryable || failures >= 2) {
            stopSession();
            setMicNotice(message + ' Voice session ended. Use Start voice or the command input.');
            sensoryEngine.speak(message + ' Voice session ended.', sensoryRef.current);
            window.setTimeout(() => commandInputRef.current?.focus(), 50);
            return;
          }
          setMicNotice(message);
          setState(prev => ({ ...prev, voiceState: 'Clarification', spokenFeedback: message }));
          sensoryEngine.speak(message, sensoryRef.current);
          afterSpeech(listen);
        },
      });
    };
    sensoryEngine.pauseSpeech();
    const opening = stateRef.current.view === 'landing'
      ? dispatchSpatialCommand(stateRef.current, 'start exploring')
      : null;
    const welcome = 'Voice session started. Say a scene name, describe this scene, or find an object. Say stop listening to end.';
    if (opening) {
      const next = { ...opening.state, spokenFeedback: welcome };
      stateRef.current = next;
      setState(next);
    } else {
      setState(prev => ({ ...prev, spokenFeedback: welcome }));
    }
    sensoryEngine.speak(welcome, sensoryRef.current);
    afterSpeech(listen);
  }, [speechProvider, stopSession]);

  useEffect(() => {
    const onHidden = () => { if (document.hidden && activeRef.current) stopSession(); };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      activeRef.current = false;
      sessionRef.current += 1;
      if (retryRef.current !== null) window.clearTimeout(retryRef.current);
      speechProvider.stop();
      sensoryEngine.pauseSpeech();
    };
  }, [speechProvider, stopSession]);

  useEffect(() => {
    if ((settingsOpen || calibrationOpen || sensory.screenReaderMode) && activeRef.current) {
      stopSession();
      setMicNotice('Voice session stopped. Use the command input or restart voice after closing settings.');
    }
  }, [settingsOpen, calibrationOpen, sensory.screenReaderMode, stopSession]);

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
      } else if (key === 'z') {
        e.preventDefault();
        runCommand('go back');
      } else if (key === 'e') {
        e.preventDefault();
        setA11y((p) => ({ ...p, eyesFreeMode: !p.eyesFreeMode }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleMic, runCommand]);

  const handleExplorePoint = (point: NormalizedPoint) => {
    setState((prev) => applyOutcome(moveCursorToPoint(prev, point)));
  };

  const handleModeChange = (mode: ExperienceMode) => {
    const cmd =
      mode === 'explore-scene'
        ? 'explore scene'
        : mode === 'experience-shapes'
          ? 'experience shapes'
          : 'spatial discovery';
    runCommand(cmd);
  };

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="topbar">
        <div className="brand-mark">
          <h1 className="brand-title">SPARSHA</h1>
          <p className="brand-tagline">Experience beyond sight.</p>
        </div>

        <nav className="row-wrap" aria-label="Primary Controls">
          {state.view === 'workspace' && (
            <button
              type="button"
              className="btn"
              onClick={() => { stopSession(); setState((p) => ({ ...p, view: 'landing' })); }}
            >
              Overview
            </button>
          )}
          <button
            type="button"
            className={`btn ${a11y.eyesFreeMode ? 'btn-active' : ''}`}
            aria-pressed={a11y.eyesFreeMode}
            onClick={() => setA11y((p) => ({ ...p, eyesFreeMode: !p.eyesFreeMode }))}
          >
            {a11y.eyesFreeMode ? 'Eyes-Free: ON' : 'Eyes-Free Mode'}
          </button>
          <button type="button" className="btn" onClick={() => setCalibrationOpen(true)}>
            Calibration
          </button>
          <button type="button" className="btn" onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
        </nav>
      </header>

      <main id="main-content">
        {state.view === 'landing' ? (
          <section className="landing-grid" aria-label="SPARSHA Introduction">
            <div>
              <h2 className="hero-title">Experience beyond sight.</h2>
              <p className="hero-subtitle">
                Explore shapes, spaces and visual information through voice and sound.
              </p>
              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-mic"
                  onClick={() => runCommand('start exploring')}
                >
                  Start exploring
                </button>
                <button type="button" className="btn btn-primary btn-mic" onClick={handleToggleMic}>
                  Start with voice
                </button>
                <button
                  type="button"
                  className="btn btn-mic"
                  onClick={() => {
                    setState((prev) => applyOutcome(switchScene(prev, 'living-room', 'explore-scene')));
                    setCalibrationOpen(true);
                  }}
                >
                  Experience a guided demo
                </button>
              </div>
              <p className="hero-note">
                Designed for blind and low-vision learners across India to investigate spatial
                relationships, object boundaries, and geometry independently. Intended for digital
                spatial exploration—not physical obstacle avoidance or navigation.
              </p>
            </div>

            <div className="concept-panel">
              <p className="meta-line" style={{ marginTop: 0, marginBottom: '0.75rem' }}>
                Interactive spatial preview — activate any region to hear directional sound:
              </p>
              <svg viewBox="0 0 360 240" width="100%" role="group" aria-label="Spatial sound preview">
                <title>Interactive Spatial Audio Concept</title>
                <circle cx={180} cy={120} r={96} fill="none" stroke="#334155" strokeWidth={1.5} />
                <circle cx={180} cy={120} r={54} fill="none" stroke="#334155" strokeWidth={1.5} />
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Hear left object sound"
                  style={{ cursor: 'pointer' }}
                  onClick={() =>
                    sensoryEngine.playCue(
                      { kind: 'enter-object', point: { x: 0.2, y: 0.5 }, description: 'Left sound' },
                      sensory
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      sensoryEngine.playCue(
                        { kind: 'enter-object', point: { x: 0.2, y: 0.5 }, description: 'Left sound' },
                        sensory
                      );
                    }
                  }}
                >
                  <circle cx={78} cy={120} r={22} fill="rgba(56, 189, 248, 0.2)" stroke="#38bdf8" strokeWidth={2} />
                  <text x={78} y={125} textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="700">
                    Left
                  </text>
                </g>
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Hear centre object sound"
                  style={{ cursor: 'pointer' }}
                  onClick={() =>
                    sensoryEngine.playCue(
                      { kind: 'enter-object', point: { x: 0.5, y: 0.35 }, description: 'Centre sound' },
                      sensory
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      sensoryEngine.playCue(
                        { kind: 'enter-object', point: { x: 0.5, y: 0.35 }, description: 'Centre sound' },
                        sensory
                      );
                    }
                  }}
                >
                  <rect x={150} y={82} width={60} height={44} rx={6} fill="rgba(251, 191, 36, 0.22)" stroke="#fbbf24" strokeWidth={2} />
                  <text x={180} y={109} textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="700">
                    Centre
                  </text>
                </g>
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Hear right corner sound"
                  style={{ cursor: 'pointer' }}
                  onClick={() =>
                    sensoryEngine.playCue(
                      { kind: 'corner', point: { x: 0.82, y: 0.65 }, description: 'Right corner' },
                      sensory
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      sensoryEngine.playCue(
                        { kind: 'corner', point: { x: 0.82, y: 0.65 }, description: 'Right corner' },
                        sensory
                      );
                    }
                  }}
                >
                  <polygon points="282,96 308,144 256,144" fill="rgba(52, 211, 153, 0.2)" stroke="#34d399" strokeWidth={2} />
                  <text x={282} y={136} textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">
                    Right
                  </text>
                </g>
              </svg>
            </div>
          </section>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Mode & Scene Bar */}
            <section className="surface" aria-label="Experience and Scene Selection">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <div className="row-wrap" role="tablist" aria-label="SPARSHA Experiences">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.mode === 'explore-scene'}
                    className={`btn ${state.mode === 'explore-scene' ? 'btn-active' : ''}`}
                    onClick={() => handleModeChange('explore-scene')}
                  >
                    Explore a Scene
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.mode === 'experience-shapes'}
                    className={`btn ${state.mode === 'experience-shapes' ? 'btn-active' : ''}`}
                    onClick={() => handleModeChange('experience-shapes')}
                  >
                    Experience Shapes
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.mode === 'spatial-discovery'}
                    className={`btn ${state.mode === 'spatial-discovery' ? 'btn-active' : ''}`}
                    onClick={() => handleModeChange('spatial-discovery')}
                  >
                    Spatial Discovery
                  </button>
                </div>

                <div className="row-wrap">
                  <label htmlFor="scene-select" className="sr-only">
                    Select Example Scene
                  </label>
                  <select
                    id="scene-select"
                    className="select-input"
                    aria-label="Select Example Scene"
                    value={state.scene.id}
                    onChange={(e) =>
                      setState((prev) => applyOutcome(switchScene(prev, e.target.value)))
                    }
                  >
                    {EXAMPLE_SCENES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {state.mode === 'spatial-discovery' && (
              <section className="discovery-banner" aria-label="Spatial Discovery Challenge">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>Spatial Discovery Challenge:</strong> {state.scene.discoveryChallenge.prompt}
                    {state.discoverySolved && ' (Solved)'}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => runCommand('check answer')}
                  >
                    Check Answer
                  </button>
                </div>
              </section>
            )}

            <div className="workspace-layout">
              <SpatialCanvas
                scene={state.scene}
                cursor={state.cursor}
                selectedObjectId={state.selectedObjectId}
                boundaryTrace={state.boundaryTrace}
                eyesFreeMode={a11y.eyesFreeMode}
                onExplorePoint={handleExplorePoint}
                onMoveStep={(dir) => runCommand(`move ${dir}`)}
                onSelectObject={(id) => {
                  const obj = state.scene.objects.find((o) => o.id === id);
                  if (obj) runCommand(`find ${obj.label}`);
                }}
              />

              <section className="surface" aria-label="Voice and Exploration Controls">
                <h2>Voice &amp; Sensory Feedback</h2>

                <div className="row-wrap" style={{ marginBottom: '0.9rem' }}>
                  <button
                    type="button"
                    className={`btn btn-mic ${state.voiceState === 'Listening' ? 'btn-listening' : 'btn-primary'}`}
                    onClick={() => void handleToggleMic()}
                    aria-pressed={sessionActive}
                  >
                    {sessionActive ? (state.voiceState === 'Listening' ? 'Listening… Stop voice (Alt+M)' : 'Voice session active · Stop voice (Alt+M)') : 'Start voice (Alt+M)'}
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('repeat')}>
                    Repeat (Alt+R)
                  </button>
                  <button type="button" className="btn" onClick={() => { stopSession(); runCommand('stop'); }}>
                    Stop
                  </button>
                </div>

                <div className="transcript-box" role="status" aria-live="polite" aria-atomic="true">
                  <p className="transcript-text">{state.spokenFeedback}</p>
                  {state.lastCue && (
                    <p className="meta-line">Sensory cue: {state.lastCue.description}</p>
                  )}
                  {micNotice && (
                    <p className="meta-line" style={{ color: 'var(--warning)' }}>
                      {micNotice}
                    </p>
                  )}
                </div>

                <form
                  className="command-form"
                  style={{ marginTop: '0.9rem' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!commandInput.trim()) return;
                    runCommand(commandInput);
                    setCommandInput('');
                  }}
                >
                  <label htmlFor="accessible-command-input" className="sr-only">
                    Voice, Keyboard, or Wispr Flow Command Input
                  </label>
                  <input
                    ref={commandInputRef}
                    id="accessible-command-input"
                    type="text"
                    className="text-input"
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    placeholder='Try "What is in this scene?" or "Take me to the table"'
                  />
                  <button type="submit" className="btn btn-primary">
                    Send
                  </button>
                </form>

                <div className="row-wrap" style={{ marginTop: '0.9rem' }}>
                  <button type="button" className="btn" onClick={() => runCommand('describe this scene')}>
                    Describe Scene
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('explore the boundary')}>
                    Explore Boundary
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('what is nearby')}>
                    Nearby
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('compare')}>
                    Compare
                  </button>
                  {state.mode === 'experience-shapes' && (
                    <button type="button" className="btn" onClick={() => runCommand('rotate 45')}>
                      Rotate 45°
                    </button>
                  )}
                  <button type="button" className="btn" onClick={() => runCommand('go back')}>
                    Go Back (Alt+Z)
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('return to the centre')}>
                    Centre
                  </button>
                </div>

                <div className="row-wrap" style={{ marginTop: '0.6rem' }} aria-label="Directional Movement">
                  <button type="button" className="btn" onClick={() => runCommand('move left')}>
                    Move Left
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('move right')}>
                    Move Right
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('move up')}>
                    Move Up
                  </button>
                  <button type="button" className="btn" onClick={() => runCommand('move down')}>
                    Move Down
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      <SensoryTutorialDialog
        open={calibrationOpen}
        onClose={() => setCalibrationOpen(false)}
        settings={sensory}
      />
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        sensory={sensory}
        onChangeSensory={setSensory}
        a11y={a11y}
        onChangeA11y={setA11y}
      />
    </div>
  );
}

export default App;
