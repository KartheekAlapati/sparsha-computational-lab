# SPARSHA — Eyes-Free Computational Laboratory

**SPARSHA** is an eyes-free, voice-first computational laboratory for blind and low-vision computer science students in India, built for the **Scaler × Wispr Flow India Runs on Voice Hackathon**.

Every algorithm runs on a deterministic TypeScript execution engine—no AI model ever determines computational results. Voice is the primary interaction method, paired with Web Audio spatial/pitch cues, speech synthesis, screen-reader-safe ARIA live regions, full keyboard navigation, and an accessible command input for external dictation tools such as Wispr Flow.

---

## Implemented Capabilities

- **Deterministic Execution Runtime** (`src/engine/`):
  - Immutable state snapshots, step-by-step `ExecutionEvent` records (`stepNumber`, `operationType`, `previousState`, `updatedState`, `affectedElements`, `spokenExplanation`, `audioCue`, `timestamp`), undo, redo, restart, and deterministic replay.
- **Binary Search Tree (BST) Laboratory** (`src/engine/bst.ts`):
  - Create tree from spoken values (with confirmation gate), insert nodes, step-by-step search with student prediction (`smaller` / `greater`) and non-corrupting error feedback, node exploration (`left`, `right`, `parent`, `current`, `root`), and `inorder` / `preorder` / `postorder` traversals.
- **Sorting Laboratory** (`src/engine/sorting.ts`):
  - Bubble sort and insertion sort with comparison/swap events, step-by-step prediction (`swap` / `no swap`), and reversible execution.
- **Linked List Laboratory** (`src/engine/linkedList.ts`):
  - Create list, insert at head/tail, delete by value, traverse, explore `head` / `tail` / `next` pointers, and detect invalid operations (deleting from empty list, missing value, advancing past tail).
- **Sensory Rendering Engine** (`src/audio/sensoryEngine.ts`):
  - Web Audio API cues: left-channel (`-0.85` pan), right-channel (`+0.85` pan), comparison, swap transition, found chime, gentle invalid warning, and bounded relative pitch (`220–660 Hz`).
  - Adjustable volume, speech rate, audio cue intensity, mono-audio mode, and Screen Reader Mode (disables `speechSynthesis` to avoid duplicate speech with ARIA live regions).
  - Interactive Guided Sensory Tutorial dialog.
- **Indian-Language Voice Compiler** (`src/compiler/`):
  - Supports Indian English (`en-IN`), Telugu (`te-IN` Unicode and transliterated), and Telugu-English mixed commands.
  - Spoken number normalization, strict schema validation, and explicit ambiguity detection (never silently guesses).
- **Error Recovery & Voice State Machine** (`Idle → Listening → Processing → Clarification / Confirmation → Execution → Feedback`):
  - Echo cancellation & noise suppression (`getUserMedia` constraints), automatic speech pause before listening, timeout/silence handling, and automatic keyboard input focus after repeated failures.
- **Accessibility & UI**:
  - Semantic HTML, skip link, visible focus rings, accessible dialogs, Eyes-Free Mode, High Contrast mode, Reduced Motion, Text Scaling (`100%`–`175%`), and keyboard shortcuts (`Alt+M`, `Alt+R`, `Alt+N`, `Alt+Z`, `Alt+Y`, `Alt+E`).

---

## Live & Verified Deployment

- **Production HTTPS**: https://sparsha-computational-lab.vercel.app (no login or API keys required)
- **Public Repository**: https://github.com/KartheekAlapati/sparsha-computational-lab
- **Docker CI Verification**: Verified on `ubuntu-latest` via GitHub Actions ([Run 46127119589](https://github.com/KartheekAlapati/sparsha-computational-lab/actions/runs/46127119589))

---

## Quick Start (Zero API Keys Required)

### Option 1: Docker Compose (Recommended for Judges)

No `.env` file, API keys, or paid accounts are required.

```bash
docker compose up --build
```

Open **http://localhost:8080** in Google Chrome or Microsoft Edge (`localhost` is a secure context for microphone access and the Web Speech API).

Health check endpoint: `http://localhost:8080/health` (returns `200 OK`).

### Option 2: Local Node.js Development

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open **http://localhost:5173**.

### Option 3: Production Build & Optional Vercel Deployment

```bash
npm run build
npm run preview
```

A `vercel.json` configuration is included for static SPA deployment over HTTPS (required for browser microphone access on public origins).

---

## Testing

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit & integration suite
npm run test:e2e    # Playwright E2E + axe-core WCAG 2.2 AA audit
```

See [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) for actual test outputs and [docs/USER-TESTING.md](docs/USER-TESTING.md) for the manual microphone and blind/low-vision usability protocol.

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Accessibility](docs/ACCESSIBILITY.md)
- [Supported Voice Commands](docs/VOICE-COMMANDS.md)
- [Dependencies, Privacy & Risks](docs/DEPENDENCIES-AND-RISKS.md)
- [Manual & User Testing Protocol](docs/USER-TESTING.md)
- [Test Results](docs/TEST-RESULTS.md)
- [3-Minute Demo Script](docs/DEMO-SCRIPT.md)
- [Pitch Deck Content](docs/PITCH-DECK-CONTENT.md)
