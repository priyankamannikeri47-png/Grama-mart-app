# GRAMA MART — Before and After: Testing Skills Improvement Document

**Project Documentation | Verified 27 December 2026**  
**Repository Verification Source:** Live project files, `package.json`, `playwright.config.ts`, `vitest.config.ts`, `eslint.config.js`, `firestore.rules`, `firebase-blueprint.json`, `.github/workflows/qa-pipeline.yml`, and fresh local test runs on 27 December 2026.

---

## 1. Introduction

**Grama Mart** is a hyperlocal grocery marketplace application connecting customers with nearby grocery stores in Gokak, Karnataka. It includes the main storefront, a dual voice/chat AI shopping assistant, automatic date-based Indian festival banners, and role-based **Customer Desktop**, **Shopkeeper Desktop**, and **Admin Panel** workspaces backed by **Firebase Authentication** and **Firebase Firestore**.

This document records:
1. The **initial testing selection** (**Before**),
2. The **gaps identified** in that initial plan,
3. The **expanded 9-area testing plan** (**After**) aligned with the actual repository, and
4. The **verified test execution results** captured directly from this repository on **27 December 2026**.

---

## 2. Verified Technology Stack

Every technology listed below is verified directly in `package.json`, `metadata.json`, `server.ts`, `firebase-applet-config.json`, or configuration files:

| Layer | Verified Technology | Version / Repository Evidence |
| --- | --- | --- |
| Frontend UI | **React** & **TypeScript** | `react ^19.0.1`, `typescript ^7.0.2` (`package.json`) |
| Build Tool & Styling | **Vite** & **Tailwind CSS** | `vite ^8.3.0`, `@tailwindcss/vite ^4.3.3` (`package.json`) |
| Backend Server | **Express** on **Node.js** | `express ^4.21.2`, `@types/node ^22.14.0` (`server.ts`) |
| Database & Auth | **Firebase Firestore & Firebase Auth** | `firebase ^13.5.1`, `firebase-applet-config.json`, `firestore.rules`, `firebase-blueprint.json` |
| Maps & Charts | **Google Maps Platform & Recharts** | `@vis.gl/react-google-maps ^1.10.2`, `leaflet ^1.9.4`, `recharts ^3.11.3` |
| AI Integration | **Gemini Interactions API** | `@google/genai ^2.4.0`, `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` (`metadata.json`, `server.ts`) |
| E2E / API / Security Tests | **Playwright** & **Zod 4** | `@playwright/test ^1.66.1`, `zod ^4.6.7` (`playwright.config.ts`, `tests/api/`) |
| Unit Tests | **Vitest** | `vitest ^5.1.2` (`vitest.config.ts`, `src/__tests__/`) |
| Firestore Rules Lint | **ESLint Security Rules Plugin** | `eslint ^10.17.0`, `@firebase/eslint-plugin-security-rules ^0.0.2` (`eslint.config.js`) |
| CI/CD QA Pipeline | **GitHub Actions** | `.github/workflows/qa-pipeline.yml` (includes Semgrep, TruffleHog, OSV-Scanner, Syft SBOM, and k6 jobs) |
| Load Test Scripts | **k6 scripts** | `load-tests/api-load.js`, `load-tests/api-soak.js`, `load-tests/api-spike.js` |

---

## 3. Before Changes — Initial Selection

The initial planning baseline contained six general testing areas before expansion:

| No. | Initial Selection | Original Purpose |
| --- | --- | --- |
| 1 | Playwright | Browser automation and end-to-end testing |
| 2 | Code Review | Review code quality, logic, and maintainability |
| 3 | API Testing | Validate backend endpoints and error handling |
| 4 | Static Analysis / Security | Identify insecure coding patterns and rule issues |
| 5 | Vitest | Unit and component testing |
| 6 | k6 | Performance and load testing |

---

## 4. Gaps Identified in the Initial Selection

1. **Database integrity & tenant isolation missing:** Firestore schema validation, atomic stock decrements, and shopkeeper-to-shopkeeper data isolation were not listed as a dedicated testing area.
2. **Payment state workflow missing:** Order payment modes (`Cash on Delivery`, `UPI`, `Card`, `Online Payment`) and payment status transitions (`Pending` / `Paid`) needed explicit mock/sandbox coverage.
3. **Accessibility missing:** Keyboard navigation, modal close labels (`aria-label="Close modal"`), focus indicators, and readable contrast were not tracked separately.
4. **Tools vs. AI Agent Skills conflation:** Executable testing frameworks (Playwright, Vitest, k6) are distinct from `SKILL.md` agent instruction packages. Repositories must be checked for an actual `SKILL.md` file before adoption.
5. **Incomplete role mapping:** Coverage needed to map explicitly to Customer, Shopkeeper, Admin, and planned Delivery workflows.

---

## 5. Changes Made — Expanded 9-Area Testing Plan (After)

The original six areas were retained and mapped to actual repository tooling, and **Database Testing (Firestore)**, **Payment Testing**, and **Accessibility Testing** were added:

| No. | Testing Area / Tool | Purpose in Grama Mart | Verified Status (27 Dec 2026) |
| --- | --- | --- | --- |
| 1 | **Playwright (E2E)** | Desktop & mobile workflows for Storefront, Search, Cart, Roles, Shopkeeper & Admin | **Desktop:** 15 passed, 2 skipped · **Mobile:** 17 passed |
| 2 | **Code Review & Type-Check** | Static TypeScript verification and logic/architecture review | **Pass:** `npm run lint` (`tsc --noEmit`) 0 errors |
| 3 | **API Testing (Playwright + Zod 4)** | Validate `/api/health`, `/api/assistant`, schemas, malformed JSON, rate limiting & errors | **Pass:** 28 passed (`tests/api/`) |
| 4 | **Security & Static Analysis** | OWASP/LLM Top 10 checks, path traversal, XSS escaping, ESLint Firestore rules, CI Semgrep | **Pass:** 5/5 Playwright security · `eslint firestore.rules` clean · Semgrep configured in CI only |
| 5 | **Vitest (Unit Testing)** | Pure logic tests for catalog, festival calendar & assistant security helpers | **Pass:** 42 passed (3 test files in `src/__tests__/`) |
| 6 | **Performance (Playwright & k6)** | Lab LCP/CLS checks (`web-vitals.spec.ts`) & k6 load/soak/spike scripts | **Finding:** `web-vitals.spec.ts` timed out (1 failed — see Section 6) · k6 scripts ready in `load-tests/` (CI only) |
| 7 | **Database Testing (Firestore)** | Schema rules, atomic stock decrement batches, per-user/per-shop isolation | **Rules Deployed & Linted:** `firestore.rules`, `firebase-blueprint.json`, `security_spec.md` · Automated emulator suite planned |
| 8 | **Payment Testing** | `Cash on Delivery`, `UPI`, `Card`, `Online Payment` state consistency (`Pending` / `Paid`) | **Modeled in App:** No live payment gateway; sandbox/mock automated suite planned |
| 9 | **Accessibility Testing** | Keyboard focus rings, modal close `aria-label`, form labels & contrast | **Partial:** `aria-label="Close modal"` & focus styles verified; automated audit not yet installed |

---

## 6. Verified Test Execution Results (27 December 2026)

All results below were executed directly against the current repository:

| Check / Suite | Command / Project | Passed | Failed | Skipped | Notes |
| --- | --- | :---: | :---: | :---: | --- |
| TypeScript Check | `npm run lint` (`tsc --noEmit`) | Pass | 0 | 0 | Zero compilation errors |
| Production Build | `vite build` (`compile_applet`) | Pass | 0 | 0 | Clean bundle build |
| Firestore Rules Lint | `npx eslint firestore.rules` | Pass | 0 | 0 | Zero security-rule lint errors |
| Unit Tests | `npm run test:unit` (Vitest) | **42** | 0 | 0 | `assistantSecurity` (21), `festivalCalendar` (16), `catalog` (5) |
| API Contract & Security | `playwright --project=api` | **28** | 0 | 0 | `assistant-contract.spec.ts`, `assistant-security.spec.ts` |
| OWASP / LLM Security | `playwright --project=security` | **5** | 0 | 0 | Headers, path traversal, XSS, oversized payloads |
| Desktop Browser E2E | `playwright --project=chromium` | **15** | 0 | 2 | 2 mobile-only specs intentionally skipped |
| Mobile Browser E2E | `playwright --project=mobile-chrome` | **17** | 0 | 0 | Pixel 7 viewport |
| Lab Performance (CWV) | `playwright --project=performance` | 0 | **1** | 0 | **Known issue:** `waitForLoadState('networkidle')` timed out at 30s because live Firestore `onSnapshot` listeners keep a persistent stream open on `/`. |

> **Actionable follow-up on Performance test:** Update `e2e/tests/performance/web-vitals.spec.ts` to wait for `load` (plus a short observation window for LCP/CLS entries) instead of `networkidle`, since real-time Firestore `onSnapshot` subscriptions keep the connection active.

---

## 7. Before vs. After Comparison

| Before (Initial Draft) | After (Verified & Expanded Plan) |
| --- | --- |
| 6 general testing areas | 9 structured, role-mapped testing areas |
| Database testing not listed | Dedicated **Firebase Firestore** rules & isolation testing added |
| Payment workflow testing not listed | Dedicated **COD / UPI / Card / Online Payment** status testing added |
| Accessibility testing not included | Dedicated **Accessibility** checks added (partial implementation verified) |
| Tool vs. Agent Skill distinction unclear | Clearly separates executable tools from `SKILL.md` instruction guides |
| No live test evidence recorded | Fresh 27 Dec 2026 verified counts recorded honestly, including the 1 performance timeout |

---

## 8. GitHub Actions QA Pipeline Summary

`.github/workflows/qa-pipeline.yml` defines four CI jobs running on pull requests and pushes to `main`:
1. **`unit-and-typecheck`** — Node.js 22, `npm run lint`, `npm run test:coverage`, `npm run build`, uploads `coverage/`.
2. **`playwright-e2e-api-security`** — Installs Chromium, starts `server.ts`, runs `api`, `security`, `chromium`, `mobile-chrome`, and `performance` Playwright projects, uploads `test-results/` and `playwright-report/`.
3. **`security-scans`** — TruffleHog (secret scan), OSV-Scanner (`bun.lock`), Semgrep (`p/owasp-top-ten`), and Syft SBOM (`sbom.spdx.json`).
4. **`performance-k6`** — Uses `grafana/setup-k6-action@v1` to run `load-tests/api-load.js` and `load-tests/api-spike.js` against the local CI server.

---

## 9. Skill Verification Rules & Expected Benefits

- **Verify before adopting any GitHub Agent Skill:** Confirm the repository contains an actual `SKILL.md`, check stack compatibility, and never mark unexecuted tools as passed.
- **Keep tool vs. skill separate:** Playwright, Vitest, ESLint, Semgrep, and k6 are testing tools/actions; a `SKILL.md` is a guide explaining how to apply them.
- **Expected benefits:** Earlier defect detection across Customer/Shopkeeper/Admin flows, verified API and security boundaries, honest tracking of open issues (such as the `networkidle` web-vitals timeout), safer mock/sandbox payment checks, and better accessibility across desktop and mobile devices.

---

## 10. Conclusion

Grama Mart now has a verified, evidence-backed 9-area testing document aligned strictly with its live **React 19, Vite 8, TypeScript, Tailwind CSS v4, Express 4, Firebase Firestore & Auth, Gemini Interactions API, Playwright + Zod 4, and Vitest** codebase. All verified counts reflect actual execution on **27 December 2026**, and remaining items (fixing the `networkidle` wait in `web-vitals.spec.ts`, running CI-only Semgrep/k6 jobs, automated Firestore emulator tests, sandbox payment tests, and automated accessibility scanning) are clearly marked as open follow-ups.
