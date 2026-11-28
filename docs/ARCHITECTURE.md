# SPARSHA Architecture

## Design Principles

1. **Deterministic Computation**: Algorithms (`src/engine/bst.ts`, `src/engine/sorting.ts`, `src/engine/linkedList.ts`) are pure TypeScript functions. No LLM or probabilistic model ever computes or alters algorithm state.
2. **Event-Sourced Timeline**: Every operation emits an `ExecutionEvent<TState>` with `stepNumber`, `operationType`, `previousState`, `updatedState`, `affectedElements`, `spokenExplanation`, `audioCue`, and `timestamp`. `src/engine/history.ts` manages immutable snapshots for undo, redo, restart, and deterministic replay.
3. **Provider-Abstracted Speech**: `SpeechRecognitionProvider` (`src/speech/speechProvider.ts`) decouples speech capture from command compilation. `BrowserSpeechRecognitionProvider` uses the browser's `SpeechRecognition` / `webkitSpeechRecognition` API with `echoCancellation` and `noiseSuppression`. External dictation tools (e.g., Wispr Flow) work seamlessly via the accessible command input.
4. **Multimodal Sensory Parity**: Every `AudioCueDescriptor` produced by the execution engine is rendered both as Web Audio synthesis (`src/audio/sensoryEngine.ts`) and as text/ARIA live region output.

## Directory Structure

```text
src/
├── audio/
│   └── sensoryEngine.ts       # Web Audio synthesis + SpeechSynthesis wrapper
├── compiler/
│   ├── numberParser.ts        # English, Telugu (script & transliterated) number parser
│   └── voiceCompiler.ts       # Context-aware deterministic command compiler
├── components/
│   ├── AlgorithmVisualizer.tsx # Sighted collaborator SVG/DOM views (hidden in Eyes-Free mode)
│   ├── HelpCommandsDialog.tsx  # Accessible keyboard & voice command reference
│   └── SensoryTutorialDialog.tsx # Interactive guided audio cue tutorial
├── engine/
│   ├── bst.ts                 # Binary Search Tree engine
│   ├── history.ts             # Immutable snapshot timeline (undo/redo/restart/replay)
│   ├── linkedList.ts          # Singly Linked List engine
│   └── sorting.ts             # Bubble Sort & Insertion Sort engine
├── runtime/
│   └── labController.ts       # Voice state machine & command dispatcher
├── speech/
│   └── speechProvider.ts      # SpeechRecognitionProvider + Browser Web Speech implementation
├── styles/
│   └── app.css                # Academic UI styles, high-contrast, text-scale, reduced-motion
├── types/
│   └── runtime.ts             # Core strongly-typed interfaces
├── App.tsx                    # Main accessible laboratory workspace
└── main.tsx                   # Entry point
```

## Voice State Machine

```text
Idle ──(Alt+M / Speak)──▶ Listening ──(transcript)──▶ Processing
  ▲                                                       │
  │                                  ┌────────────────────┼────────────────────┐
  │                                  ▼                    ▼                    ▼
  │                            Confirmation         Clarification          Execution
  │                            ("Confirm?")       (Ambiguous/Invalid)    (Pure Engine)
  │                                  │                    │                    │
  └──────────── Feedback ◀───────────┴────────────────────┴────────────────────┘
```
