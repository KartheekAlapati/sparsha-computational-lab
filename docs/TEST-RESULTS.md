# SPARSHA — Test & Verification Results

**Verification Date**: 2026-11-28  
**Environment**: Windows (`Node.js v24.18.0`, `npm 11.16.0`, Playwright Chromium `v1255`) + GitHub Actions `ubuntu-latest`

---

## 1. Automated Verification Results (Local & Live Vercel Production)

| Check | Command / Target | Outcome | Details |
| :--- | :--- | :--- | :--- |
| TypeScript Check | `npm run typecheck` | **PASSED** | `tsc --noEmit` exited with code `0` (0 errors). |
| Production Build | `npm run build` | **PASSED** | `tsc -b && vite build` exited with code `0` (`dist/index.html`, CSS `6.35 kB`, JS `304.16 kB`). |
| Vitest Unit & Integration | `npm test` | **PASSED** | 4/4 test files, 14/14 tests passed (`engines.test.ts`: 4, `bst.test.ts`: 3, `compiler.test.ts`: 5, `ui.test.tsx`: 2). |
| Playwright E2E + `axe-core` (Local) | `npx playwright test --reporter=list` | **PASSED** | 2/2 tests passed (`8.7s`) with `0` WCAG 2.2 AA `axe-core` violations. |
| Playwright E2E + `axe-core` (Vercel HTTPS) | `PLAYWRIGHT_BASE_URL=https://sparsha-computational-lab.vercel.app npx playwright test` | **PASSED** | 2/2 tests passed (`11.7s`) against live production HTTPS without login or API keys. |

---

## 2. Docker Compose & CI Verification (Ubuntu Runner)

- **Status**: **PASSED** on clean `ubuntu-latest` GitHub Actions runner (no `.env`, no API keys, no secrets).
- **Workflow Run**: [46127119589](https://github.com/KartheekAlapati/sparsha-computational-lab/actions/runs/46127119589) (Job `140924071908`, duration `54s`).
- **Verified Steps**:
  1. `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
  2. `docker compose config` validation.
  3. `docker compose up -d --build` (without `.env` or secrets).
  4. Container `healthy` status via Docker `HEALTHCHECK`.
  5. HTTP verification of `http://127.0.0.1:8080/health` (`OK`) and `http://127.0.0.1:8080/` (`SPARSHA`).
  6. Playwright E2E and `axe-core` WCAG 2.2 AA tests executed against `http://127.0.0.1:8080`.
  7. Clean `docker compose down -v`.
- **Local Windows Host Note**: `docker` CLI is not installed on the local Windows machine; Docker verification is evidenced via the clean `ubuntu-latest` CI runner above.

---

## 3. Genuine Microphone & Human Usability Testing

- **Genuine Microphone Recognition**: **PENDING** (automated Vitest and Playwright tests use typed/dispatched inputs and do not prove real physical microphone recognition).
- **NVDA / Screen-Reader Usability**: **PENDING** (automated `axe-core` scans do not prove full WCAG 2.2 AA compliance without NVDA/JAWS/VoiceOver and human testing).
- See [docs/USER-TESTING.md](USER-TESTING.md) for the exact step-by-step manual testing checklist.
