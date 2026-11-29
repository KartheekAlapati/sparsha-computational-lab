# SPARSHA — Test & Verification Results (`feat/sensory-exploration`)

**Verification Date**: 2026-11-29  
**Branch**: `feat/sensory-exploration` (Backup of previous DSA version preserved at `backup/dsa-lab-v1` and tag `v1-dsa-lab`)

---

## 1. Automated Verification Results

| Check | Command | Outcome | Details |
| :--- | :--- | :--- | :--- |
| TypeScript Check | `npm run typecheck` | **PASSED** | `tsc --noEmit` exited with code `0`. |
| Production Build | `npm run build` | **PASSED** | `tsc -b && vite build` exited with code `0` (`dist/index.html` `0.61 kB`, CSS `5.62 kB`, JS `284.35 kB`). |
| Vitest Unit & Spatial Suite | `npm test` | **PASSED** | 2/2 test files, 8/8 tests passed (`geometry.test.ts`: 5, `exploration.test.ts`: 3). |
| Playwright E2E + `axe-core` | `npx playwright test --reporter=list` | **PASSED** | 2/2 tests passed (`12.6s`): full Explore Scene + Experience Shapes + Spatial Discovery workflows + `axe-core` WCAG 2.2 AA scan (`0` violations across landing, workspace, Eyes-Free Mode, High Contrast, mobile `390x844`, Calibration dialog, and Settings dialog). |

---

## 2. Docker & Production Deployment Status

- **Docker Compose**: Configured in `Dockerfile`, `compose.yaml`, `nginx.conf`, and `.github/workflows/ci.yml` (verified earlier on `ubuntu-latest`; local Windows host lacks `docker` CLI; CI will re-run automatically when `feat/sensory-exploration` is pushed/merged).
- **Previous Production Rollback Preserved**: `https://sparsha-computational-lab.vercel.app` remains untouched as the rollback deployment until `feat/sensory-exploration` is approved for production release.

---

## 3. Pending Human Validation

- **Genuine Microphone Recognition**: **PENDING** (requires human speaker in Chrome/Edge).
- **NVDA Screen-Reader & Blind/Low-Vision Usability**: **PENDING** (requires human evaluation).
