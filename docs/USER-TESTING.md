# Manual Microphone, NVDA Screen-Reader & Human Usability Testing Protocol

Automated Vitest and Playwright tests use typed/dispatched command inputs and automated `axe-core` rules. **They do not prove genuine physical microphone recognition or full human screen-reader usability.**

## Status

- **Genuine Microphone Recognition Test**: **PENDING (Requires human speaker & physical microphone)**
- **NVDA / Screen-Reader Usability Test**: **PENDING (Requires human screen-reader evaluation)**
- **Blind & Low-Vision Student Usability Test**: **PENDING (Requires human participants)**

---

## 1. Genuine Microphone Test Sequence (Chrome / Edge)

1. Open the production HTTPS URL (or `http://localhost:5173/` locally) in **Google Chrome** or **Microsoft Edge**.
2. Press `Alt + E` to enable **Eyes-Free Mode** and wear stereo headphones (or enable **Mono Audio Mode** if testing single-channel audio).
3. Press `Alt + M` and click **Allow** on the browser microphone permission prompt.
4. Speak each command clearly and verify both spoken synthesis and Web Audio cues:
   - `"Open tree laboratory"` → Verify `"Binary search tree laboratory opened. Tell me the values."`
   - `"Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty"` → Verify `"I heard 7 values: 50, 30, 70, 20, 40, 60, and 80. Confirm?"`
   - `"Confirm"` → Verify tree creation announcement and confirmation chime.
   - `"Search for forty, one step at a time"` → Verify `"Currently at 50. Is 40 smaller or greater?"`
   - `"Greater"` (intentional incorrect prediction) → Verify gentle warning tone and explanation without advancing or corrupting state.
   - `"Smaller"` → Verify **left-channel** audio cue and `"Correct. Moving left to 30. Currently at 30. Is 40 smaller or greater?"`
   - `"Greater"` → Verify **found** chime and `"Found 40! Search path: 50, 30, 40. Total comparisons: 3."`
   - `"Oka step venakki vellu"` → Verify Telugu-English mixed undo reverses the step.
5. Test **error recovery**:
   - Stay silent for 10 seconds → Verify timeout prompt without crashing.
   - Speak an unsupported command twice → Verify automatic focus moves to `#accessible-command-input` for keyboard or **Wispr Flow** dictation.

---

## 2. NVDA Screen-Reader Testing Instructions (Windows)

1. Launch **NVDA** (`Ctrl + Alt + N`) and open SPARSHA in Chrome or Edge.
2. Enable **Screen Reader Mode (No Duplicate Speech)** in Audio & Accessibility Settings so `window.speechSynthesis` does not talk over NVDA.
3. Verify **Skip Link**: Press `Tab` once from the top of the page → confirm `"Skip to main laboratory workspace"` is announced and moves focus to `#main-workspace` on `Enter`.
4. Verify **Landmarks & Headings**: Press `D` (landmarks) and `H` (headings) in NVDA browse mode to confirm logical structure (`banner`, `navigation`, `main`, `region`).
5. Verify **Live Region Announcements**: Submit a command via `#accessible-command-input` and confirm NVDA reads the `role="status"` `aria-live="polite"` update cleanly once.
6. Verify **Dialogs**: Open `Sensory Tutorial` and `Help & Commands`, confirm focus moves to the close button, press `Escape` to close, and verify no trapped focus.
