# SPARSHA — 10-Slide Pitch Deck Content (Evidence-Based)

## Slide 1: SPARSHA Vision
- **Title**: SPARSHA — Eyes-Free Computational Laboratory for Blind and Low-Vision CS Students
- **Vision**: Enable blind and low-vision students in India to build, predict, debug, and reason about core data structures and algorithms independently through voice, spatial audio, and screen-reader-first interaction.
- **Event**: Scaler × Wispr Flow India Runs on Voice Hackathon.

## Slide 2: The Accessibility Problem
- Computer science education relies heavily on visual tree diagrams, array bars, and pointer arrows.
- Standard screen readers narrate static text well, but cannot convey spatial branching, directional movement, or interactive step-by-step algorithm predictions.
- As a result, blind and low-vision CS students often depend on sighted peers to trace trees, sorting steps, and linked lists.

## Slide 3: Target Users & Addressable Market (Proposed Targets)
- **Primary Users**: Blind and low-vision undergraduate/high-school CS students and coding-bootcamp learners in India.
- **Secondary Users**: Inclusive CS educators and sighted collaborators (via toggleable collaborator view).
- **Proposed Beneficiary Targets** *(explicit planning assumptions, not measured market statistics or actual adoption)*:
  - Phase 1 pilot assumption: 50–100 students across 2–3 Indian accessible-education partner institutions.
  - Long-term scale assumption: 5,000+ students across Indian universities and CS training programs.

## Slide 4: Research & Existing Alternatives
- **Visual Algorithm Visualizers** (e.g., VisuAlgo): Rich visuals, but not designed for eyes-free voice-first prediction or Indian-language code-switching.
- **General LLMs / Chatbots**: Can explain concepts verbally, but probabilistic models can hallucinate algorithm steps and lack deterministic state, undo/redo, and spatial Web Audio cues.
- **SPARSHA Gap**: Combines deterministic execution with voice-first Indian-language input and multimodal sensory parity.

## Slide 5: Product Demonstration
- **Core BST Experiment**:
  1. `"Open tree laboratory"` → `"Create a tree with 50, 30, 70, 20, 40, 60 and 80"` → `"Confirm"`.
  2. `"Search for forty, one step at a time"` → Predict `"Greater"` (rejected safely without corrupting state) → Predict `"Smaller"` (left-channel Web Audio cue) → Predict `"Greater"` (found chime, exact path `50, 30, 40`, `3` comparisons).
  3. Telugu-English mixed undo: `"Oka step venakki vellu"`.
- **Secondary Laboratories**: Bubble/Insertion Sort (`"Array lo five, two, four, one pettu"`) and Linked List pointer exploration.

## Slide 6: Technical Architecture
- **100% Deterministic Engine** (`src/engine/`): Pure TypeScript BST, Sorting, and Linked List engines with immutable snapshots (`HistoryTimeline`), undo, redo, restart, and replay.
- **Indian-Language Voice Compiler** (`src/compiler/`): English, Telugu (script & transliterated), and Telugu-English mixed parsing with strict schema validation and ambiguity rejection.
- **Sensory & Speech Layer** (`src/audio/`, `src/speech/`): Web Audio API spatial/pitch cues, `SpeechRecognitionProvider` abstraction, and accessible command input for Wispr Flow / keyboard.

## Slide 7: Differentiation
- **Zero AI Hallucination in Computation**: Algorithms run deterministically; every step emits a typed `ExecutionEvent`.
- **Recognized vs. Interpreted vs. Executed**: UI transparently separates raw recognized input, interpreted command intent, and deterministic execution feedback.
- **Accessible by Construction**: Eyes-Free Mode (`Alt+E`), Mono Audio Mode, Screen Reader Mode (no duplicate speech), High Contrast, and Text Scaling (`100%–175%`).

## Slide 8: Third-Party Dependencies, Costs & Risks
- **Runtime**: React + Vite static bundle served via `nginx:1.27-alpine` in Docker (`$0` API keys, `$0` backend cost).
- **Speech Dependency & Risk**: Browser `SpeechRecognition` requires Chromium/Edge on `localhost`/HTTPS and depends on browser vendor cloud services; mitigated via the accessible command input supporting Wispr Flow and keyboard entry.

## Slide 9: Actual Engineering Validation & Pending Human Validation
- **Verified (Observed)**:
  - `npm run typecheck`: 0 errors.
  - `npm test`: 4/4 Vitest files, 14/14 tests passed.
  - `npm run build`: Production bundle built cleanly.
  - `npx playwright test`: 2/2 E2E + `@axe-core/playwright` WCAG 2.2 AA scans passed (0 violations) locally and against live Vercel HTTPS (`https://sparsha-computational-lab.vercel.app`).
  - **Docker Compose CI (`ubuntu-latest`)**: Passed (`docker compose up -d --build` without `.env`/secrets, `/health` check, and Playwright container tests).
- **Pending (Not Yet Executed)**:
  - Genuine human microphone testing and blind/low-vision NVDA usability testing (`docs/USER-TESTING.md`).

## Slide 10: Go-to-Market Strategy & Measurable Impact Targets
- **Distribution**: Open-source public GitHub repository (`sparsha-computational-lab`), one-command `docker compose up` for labs, and HTTPS static deployment (Vercel) for zero-install classroom access.
- **Measurable Impact Targets** *(to be measured post-pilot)*:
  - Task completion rate > 85% for blind/low-vision students completing BST search & prediction eyes-free.
  - `< 5%` unrecoverable voice command failures with keyboard/Wispr Flow fallback.
  - Addition of Graph/Stack/Queue laboratories and Hindi/Tamil voice compiler modules based on student feedback.
