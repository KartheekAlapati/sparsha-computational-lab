# SPARSHA Accessibility Engineering

## Core Accessibility Guarantees

- **Multimodal Sensory Parity**: Every spatial sound (panning, pitch, object entry/exit, corner pulse) has an equivalent spoken and ARIA live region text description.
- **Mono-Audio Alternative**: Centers stereo panning (`pan = 0`) while preserving pitch and spoken directional descriptions.
- **Screen Reader Mode**: Suppresses `window.speechSynthesis` so NVDA/JAWS/VoiceOver announces `role="status"` `aria-live="polite"` updates without duplicate speech.
- **Eyes-Free Mode (`Alt + E`)**: Replaces the visual SVG canvas with a structured nonvisual explorer operating on the exact same scene state.
- **Visual & Motor Accommodations**: Deep midnight navy theme with warm white text and high-contrast amber accent, High Contrast toggle, Reduced Motion toggle, Text Scaling (`100%–175%`), skip link, Escape-dismissible dialogs, and full keyboard navigation (`Arrow` keys on canvas, `Alt+M`, `Alt+R`, `Alt+Z`, `Alt+E`).
- **Honest Conformance**: Automated `axe-core` WCAG 2.2 AA scans pass with 0 violations, but full accessibility conformance requires human screen-reader and blind/low-vision user testing.
