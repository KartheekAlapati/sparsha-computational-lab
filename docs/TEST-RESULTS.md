# SPARSHA — Test & Verification Results

**Verification Date**: 2026-11-28  
**Environment**: Windows, Node.js `v24.18.0`, npm `11.16.0`, Playwright Chromium `v1255`

---

## 1. Automated Verification Results

| Check | Command | Outcome | Details |
| :--- | :--- | :--- | :--- |
| TypeScript Check | `npm run typecheck` | **PASSED** | `tsc --noEmit` exited with code `0` (0 errors). |
| Production Build | `npm run build` | **PASSED** | `tsc -b && vite build` exited with code `0` (`dist/index.html`, CSS `6.35 kB`, JS `304.07 kB`). |
| Vitest Unit & Integration | `npm test` | **PASSED** | 4/4 test files, 14/14 tests passed (`engines.test.ts`: 4, `bst.test.ts`: 3, `compiler.test.ts`: 5, `ui.test.tsx`: 2). |
| Playwright E2E + `axe-core` | `npx playwright test --reporter=list` | **PASSED** | 2/2 tests passed: full BST + Sorting + Linked List workflows, plus `axe-core` WCAG 2.2 AA scan (main workspace, Eyes-Free Mode, High Contrast, Mobile `390x844`, Sensory Tutorial dialog, Help dialog) with `0` violations. |

---

## 2. Docker Verification Status

- **Status**: **BLOCKED ON LOCAL HOST** (not passed).
- **Root Cause**: `docker` CLI / Docker Desktop is not installed or available in `PATH` on this Windows host (`docker : The term 'docker' is not recognized...` and `C:\Program Files\Docker\Docker\resources\bin\docker.exe` is absent).
- **Reproducible Verification Procedure** (for a host with Docker Desktop / Docker Engine):
  1. Ensure no `.env` file is present.
  2. Run `docker compose up --build`.
  3. Verify `http://localhost:8080/health` returns `200 OK`.
  4. Open `http://localhost:8080` in Google Chrome or Microsoft Edge and verify application startup and microphone prompt.

---

## 3. Genuine Microphone & Human Usability Testing

- **Genuine Microphone Recognition**: **PENDING** (automated Vitest and Playwright tests use typed/dispatched inputs and do not prove real physical microphone recognition).
- **Blind & Low-Vision Student Usability**: **PENDING** (automated `axe-core` scans do not prove full WCAG 2.2 AA compliance without NVDA/JAWS/VoiceOver and human testing).
- See [docs/USER-TESTING.md](USER-TESTING.md) for the exact step-by-step manual testing checklist.
