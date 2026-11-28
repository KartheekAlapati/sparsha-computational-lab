# Dependencies, Privacy, Limitations & Operating Costs

## Runtime Dependencies

- **Production**: `react`, `react-dom` (served as static assets via `nginx:1.27-alpine` in Docker).
- **Zero Backend / Zero Database / Zero Paid APIs**: All algorithm execution, audio synthesis, and command compilation run 100% locally in the browser.
- **Dev/Test**: `vite`, `typescript`, `vitest`, `@testing-library/react`, `@playwright/test`, `@axe-core/playwright`.

## External Service Availability & Browser Compatibility

- **Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)**:
  - Best supported in **Google Chrome** and **Microsoft Edge** on desktop/Android over `localhost` or `HTTPS`.
  - Firefox and some Linux/headless browsers do not support `SpeechRecognition`.
  - Browser `SpeechRecognition` typically routes audio to the browser vendor's cloud speech service (requires internet connectivity).
- **Wispr Flow / External Dictation**:
  - Works independently via the **Accessible Command Input** (`#accessible-command-input`) without requiring browser Web Speech API support.
- **Web Audio API & `speechSynthesis`**:
  - Built into modern browsers; offline-capable for local voices.

## Privacy Implications

- No user data, transcripts, or algorithm history are stored on any server or database.
- All state lives in browser memory and is cleared on page reload.
- When using browser `SpeechRecognition`, audio is subject to the user's browser vendor privacy policy.

## Known Limitations

1. Browser `SpeechRecognition` accuracy for Telugu-English code-switching varies by accent, microphone quality, and vendor model; the accessible command input + Wispr Flow provides a deterministic fallback.
2. Confidence scores are only displayed when the browser provider exposes a finite value (`confidence: number | null`); never fabricated.
3. Full WCAG 2.2 AA conformance cannot be claimed from automated `axe-core` scans alone without human screen-reader and usability testing.

## Estimated Operating Costs

- **Local / Docker**: **\$0 / month** (zero API keys, zero cloud compute).
- **Static HTTPS Hosting (e.g., Vercel / Netlify / GitHub Pages)**: **\$0 / month** on free static tiers.
