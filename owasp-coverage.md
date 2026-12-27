# OWASP Top 10 (2025) & LLM Top 10 (2025) Coverage Matrix — Grama Mart

| Category | Status | Evidence / Test / Mitigation |
| --- | --- | --- |
| **A01: Broken Access Control** | Mitigated & Tested | SPA client roles + unknown `/api/*` JSON 404 catch-all (`tests/api/assistant-contract.spec.ts`, `e2e/tests/security/owasp-headers-and-xss.spec.ts`). No private server-side user DB endpoints exposed. **Note:** Customer/Shopkeeper/Admin portals are client-side role views in this SPA demo; real multi-tenant auth requires backend RBAC/session tokens before production launch. |
| **A02: Security Misconfiguration** | Mitigated & Tested | `X-Powered-By` disabled; `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` set globally in `server.ts`. Asserted unconditionally in `tests/api/assistant-contract.spec.ts` and `e2e/tests/security/owasp-headers-and-xss.spec.ts`. |
| **A03: Software Supply Chain Failures** | Tracked in CI | `bun.lock` lockfile present; `.github/workflows/qa-pipeline.yml` configures OSV-Scanner gate and SBOM generation (`anchore/sbom-action`). Run `npm audit` / OSV-Scanner in CI. |
| **A04: Cryptographic Failures** | Mitigated (Scope Noted) | `GEMINI_API_KEY` accessed strictly server-side via `process.env.GEMINI_API_KEY` (never bundled to client). API responses set `Cache-Control: no-store`. TLS termination handled by Cloud Run ingress in deployment. |
| **A05: Injection** | Mitigated & Tested | Input control-char sanitization (`src/server/assistantSecurity.ts`), strict React text escaping (zero `dangerouslySetInnerHTML`), AI reply HTML/markdown stripping (`sanitizeAssistantReply`), XSS payload tests in `e2e/tests/security/owasp-headers-and-xss.spec.ts`. |
| **A06: Insecure Design** | Mitigated & Tested | Sliding-window rate limiter (`25 req/min/IP` with `Retry-After` and `X-RateLimit-*` headers) on `POST /api/assistant`, bounded context arrays, and strict payload limits (`512kb`). Tested in `src/__tests__/assistantSecurity.test.ts` and live burst test. |
| **A07: Authentication Failures** | Accepted Risk (Demo Scope) | This SPA prototype uses local client-side profile switching with no server-side JWT/cookie auth yet. Documented gap to harden with Firebase Auth / server sessions prior to multi-user production rollout. |
| **A08: Software or Data Integrity Failures** | Mitigated | Express JSON schema validation via Zod in API tests; structured `response_format` JSON schema enforced on Gemini output; invalid actions filtered against strict enum allowlist (`add_to_cart`, `navigate`, `filter_category`). |
| **A09: Security Logging and Alerting Failures** | Partial / CI Gap | Server logs sanitized error messages (never full request objects or API keys). External centralized alerting pipeline (e.g., Cloud Monitoring) not yet wired for this template. |
| **A10: Mishandling of Exceptional Conditions** | Mitigated & Tested | Custom Express JSON parse error middleware returns clean `400 JSON` (never HTML stack traces); catch-all `/api/*` returns `404 JSON`; Gemini errors map to clean `403`/`429`/`500`/`502`/`503` JSON responses. Tested in `tests/api/assistant-contract.spec.ts`. |

## OWASP LLM Top 10 (2025)

| ID | Category | Mitigation / Test |
| --- | --- | --- |
| **LLM01** | Prompt Injection | System instruction explicitly treats user messages/history as untrusted shopping queries; server sanitizes control chars and caps lengths. Tested in `e2e/tests/security/owasp-headers-and-xss.spec.ts`. |
| **LLM02** | Sensitive Info Disclosure | System prompt forbids revealing keys/instructions; `GEMINI_API_KEY` never leaves server; `store: false` avoids retaining user prompts server-side. |
| **LLM05** | Improper Output Handling | Gemini JSON output filtered against strict allowed types/integers and stripped via `sanitizeAssistantReply` (removes HTML tags/markdown) before rendering or TTS playback. |
| **LLM06** | Excessive Agency | Actions restricted strictly to client-side `add_to_cart`, `navigate`, and `filter_category` (no destructive/payment/external side effects). |
| **LLM10** | Unbounded Consumption | Per-IP sliding-window rate limiter (`25/min`), `MAX_MESSAGE_LENGTH=1000`, `MAX_HISTORY_ITEMS=8`, bounded catalog arrays, and `512kb` body limit. |
