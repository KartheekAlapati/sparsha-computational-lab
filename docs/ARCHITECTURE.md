# SPARSHA Architecture

## Design Principles

1. **Separation of Interpretation, Spatial Reasoning & Sensory Rendering**:
   - **Scene Model** (`src/types/spatial.ts`, `src/spatial/scenes.ts`): Normalized 2D coordinates (`0..1`), shapes, boundaries, confidence (`1.0` for curated scenes), and source metadata.
   - **Geometry & Spatial Reasoning** (`src/spatial/geometry.ts`): Pure deterministic point-in-object (circle, rectangle, polygon ray-casting), directional relationship computation (`left-of`, `right-of`, `above`, `below`, `near`), boundary/corner waypoint generation, size comparison, and shape rotation/movement.
   - **Sensory Rendering** (`src/audio/sensoryEngine.ts`): Web Audio API mapping horizontal position to stereo panning (`-0.85` to `+0.85`, or `0` in mono mode) and vertical position to bounded pitch (`220–620 Hz`), with distinct entry, exit, boundary, corner, and discovery cues.
2. **Context-Aware Voice Compiler** (`src/compiler/spatialVoiceCompiler.ts`):
   - Deterministic parser for natural exploration commands; asks targeted clarifications for incomplete commands and never exposes raw internal error codes.
3. **Speech Provider Abstraction** (`src/speech/speechProvider.ts`):
   - Uses browser `SpeechRecognition` / `webkitSpeechRecognition` with explicit browser/network limitation disclosure, plus accessible command input for keyboard and **Wispr Flow** dictation.
4. **Unified Visual & Eyes-Free State** (`src/runtime/explorationController.ts`):
   - Both the synchronized SVG canvas (`src/components/SpatialCanvas.tsx`) and the Eyes-Free spatial explorer operate on the exact same `ExplorationState` and immutable `history` snapshots.
