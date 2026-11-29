# SPARSHA — 10-Slide Pitch Deck Content

## Slide 1: Vision & Problem
- **SPARSHA — Experience beyond sight.**
- Blind and low-vision people receive flat, sequential image descriptions, but cannot independently explore spatial layouts, object boundaries, or relative positions.

## Slide 2: Research & Existing Gap
- Visual canvas tools are inaccessible without sight; generic AI chatbots can hallucinate coordinates and lack spatial Web Audio panning, corner cues, and deterministic state.
- SPARSHA separates scene representation, geometric reasoning, and sensory rendering.

## Slide 3: Target Users & Market (Planning Assumptions)
- **Users**: Blind and low-vision learners, educators, and accessible-computing labs across India.
- **Proposed Targets** *(explicit planning assumptions, not measured adoption)*: 50–100 pilot learners in Phase 1; 5,000+ learners at scale.

## Slide 4: Core Product Workflow
- **Explore a Scene**: 5 curated 2D scenes (*Living Room*, *Geometric Composition*, *Classroom*, *Floor Plan*, *Everyday Objects*).
- Voice & touch/keyboard exploration: *"What is in this scene?"* → *"Take me to the table"* → *"What is to its left?"* → *"Explore the boundary"*.

## Slide 5: Voice-First Interaction & Recovery
- Context-aware commands (*"What is above it?"*, *"Compare"*, *"Go back"*, *"Return to the centre"*).
- Incomplete commands trigger targeted clarification while preserving state; works with browser speech and **Wispr Flow**.

## Slide 6: Deterministic Spatial Architecture
- Pure TypeScript geometry (`pointInObject`, polygon ray-casting, boundary/corner waypoints, directional relationship computation).
- Web Audio API maps X → stereo pan (`-0.85` to `+0.85`, or `0` in mono) and Y → bounded pitch (`220–620 Hz`).

## Slide 7: Differentiation
- Genuine interactive spatial exploration—not an AI chatbot, screen reader, or obstacle-avoidance device.
- Unified visual SVG canvas and Eyes-Free Mode (`Alt+E`) operating on the exact same scene state.

## Slide 8: Dependencies, Costs & Risks
- React + TypeScript + Vite + Web Audio API + nginx Docker (`$0` API keys, `$0` backend cost).
- Browser `SpeechRecognition` depends on Chromium/Edge and vendor network services; accessible command input provides full fallback.

## Slide 9: Verified Engineering Results & Pending Human Validation
- **Verified**: `typecheck` (0 errors), Vitest (8/8 geometry & exploration tests), Playwright E2E + `axe-core` WCAG 2.2 AA (0 violations across desktop, mobile, Eyes-Free, High Contrast, dialogs).
- **Pending**: Genuine human microphone recognition and NVDA/blind-user usability testing.

## Slide 10: Go-to-Market & Impact Targets
- Open-source GitHub release + Docker Compose + zero-login HTTPS access.
- Post-pilot targets *(not yet measured)*: >85% eyes-free spatial discovery completion and expansion to community-contributed tactile/spatial scenes.
