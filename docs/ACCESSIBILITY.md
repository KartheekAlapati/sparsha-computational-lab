# SPARSHA Accessibility Engineering

## Core Accessibility Guarantees

1. **Multimodal Sensory Parity**:
   - Every Web Audio cue (`left`, `right`, `compare`, `swap`, `found`, `invalid`, `confirm`, `step`, `value`) has an equivalent text and ARIA live region description.
   - SPARSHA never relies solely on pitch, colour, stereo panning, or visual diagrams.
2. **Mono-Audio Support**:
   - Enabling **Mono Audio Mode** centers stereo panning (`pan = 0`) so users with single-ear hearing loss or mono speakers still hear directional cues (differentiated by descending vs. ascending pitch contours and spoken descriptions).
3. **Screen Reader Mode (No Duplicate Speech)**:
   - Enabling **Screen Reader Mode** suppresses `window.speechSynthesis` so NVDA, JAWS, or VoiceOver users hear announcements once via the `role="status"` `aria-live="polite"` region without overlapping audio.
4. **Eyes-Free Mode (`Alt+E`)**:
   - Hides visual SVG/DOM algorithm diagrams while keeping all voice, audio cue, keyboard, execution state, and experiment history controls intact.
5. **Visual & Motor Accommodations**:
   - **High Contrast** mode (`data-high-contrast="true"`).
   - **Text Scaling** (`100%`, `125%`, `150%`, `175%`).
   - **Reduced Motion** (`data-reduced-motion="true"` and `prefers-reduced-motion`).
   - **Skip Link** (`Skip to main laboratory workspace`), visible 3px keyboard focus outlines, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`), and `Escape`-dismissible modal dialogs with focus restoration.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt + M` | Start / stop microphone listening |
| `Alt + R` | Repeat last spoken feedback |
| `Alt + N` | Execute next step |
| `Alt + Z` | Undo last step |
| `Alt + Y` | Redo step |
| `Alt + E` | Toggle Eyes-Free Mode |

## WCAG 2.2 AA Audit Scope

- Automated scans via `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) are run on the main workspace and modal dialogs.
- **Important**: Automated `axe-core` checks do not prove full WCAG 2.2 AA compliance. Manual screen-reader (NVDA/JAWS/VoiceOver), keyboard-only, and blind/low-vision student usability testing are required before claiming full compliance.
