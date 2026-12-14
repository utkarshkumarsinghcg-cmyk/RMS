# RMS — Production & Portfolio-Readiness Audit

**Repository:** `C:\Users\utkarsh kumar singh\OneDrive\Desktop\NativeAssigment`
**Audit date:** 4 December 2026
**Scope:** `apps/api`, `apps/web`, `apps/mobile`, `apps/kitchen`, `packages/*`, docs, build, tests, dependencies
**Mode:** Read-only audit. No application code was modified. A disposable audit database (`rms_audit_20261204`) was seeded, exercised, then dropped; the audit server was stopped.

---

## 1. Executive verdict

**NOT READY** — do not show this to a paying client or hiring manager yet.

The backend has a genuinely good skeleton: clean route → controller → service layering, shared Zod validators, integer-paise money, tenant scoping in most services, and 76 passing integration tests. But the project currently fails its own security and integrity promises in ways a reviewer can trigger in minutes: any anonymous visitor can take over any account through the password-reset response, read and forge attendance records across tenants, and a branch manager can mint an owner account with a publicly known password. Billing accepts cancelled orders and allows the same payment to be refunded repeatedly. The web app does not build, and most of its screens display fabricated data behind a login that does not actually protect anything.

This is fixable. The architecture does not need a rewrite; it needs a focused security and wiring pass, then an honest demo layer.

---

## 2. Scorecard

| Area | Score | One-line reason |
|---|---:|---|
| Correctness | **4 / 10** | Happy paths work and tests pass, but cancelled orders can be invoiced, refunds can exceed captures, and client-supplied modifier prices are trusted. |
| Security | **2 / 10** | Account takeover via reset token, public cross-tenant attendance, manager→owner escalation, and default JWT secrets in production. |
| Performance | **5 / 10** | Sensible indexes exist in places, but menu/staff lists are unbounded, reports aggregate without limits, and nothing has been measured. |
| Architecture | **7 / 10** | Layering, shared packages, and tenant scoping are mostly consistent; attendance and billing transactions break the pattern. |
| UI/UX | **6 / 10** | Visually cohesive and clearly designed, but many screens are static mockups with no loading/error/empty states and weak accessibility. |
| Portfolio readiness | **3 / 10** | Build is red, the web demo is mostly fake, README overclaims shipped features, and there is no CI, deploy, or demo reset path. |

---

## 3. Top 10 risks

| # | Severity | Location | Risk | Evidence | Fix |
|---|---|---|---|---|---|
| 1 | **P0** | `apps/api/src/modules/auth/auth.service.ts:256-259` | Any anonymous caller can request a reset token for any email and receive it in the JSON response, then reset that account's password. Full takeover of owner/platform admin. | Runtime: `POST /api/v1/auth/forgot-password` → `200`, `resetToken` present, length 64. | Never return the token. Email it. Store only a hash with expiry, single use, and rate-limit by email + IP. |
| 2 | **P0** | `apps/api/src/modules/staff/staff.routes.ts:20-24`, `staff.service.ts:203-228`, `models/Attendance.model.ts` | Attendance check-in and listing are public. Anyone can read all staff attendance (PII) and forge records. The model has no `businessId`, so records are not tenant-isolated. | Runtime: unauthenticated `GET /staff/attendance` → `200`; `POST /staff/attendance/check-in` → `201`; injected "Audit Intruder" immediately visible. | Put both routes behind `authenticate` + permission. Add `businessId`/`branchId` to the model and scope every query. Derive identity from the token, not the body. |
| 3 | **P0** | `apps/api/src/modules/staff/staff.service.ts:69-71`, `staff.routes.ts:27`, `packages/validators/src/index.ts:101-107` | A branch manager (who has `STAFF_INVITE`) can invite an `owner` because the schema accepts any `SystemRoles` value. The new account is created active with the hardcoded password `TempPassword123!`. | Runtime: manager login → `POST /staff/invite {role:"owner"}` → `201`; login as that user with `TempPassword123!` → `200`, role `owner`. | Allowlist invitable roles by inviter role. Never create active users with a shared password; send a one-time invite token and force password setup. |
| 4 | **P0** | `apps/api/src/modules/billing/billing.service.ts:320-393` | Refunds have no cumulative or idempotency guard. The same payment can be refunded repeatedly; the invoice is driven to `refunded` while the ledger is negative. | Runtime: two full refunds of the same payment both returned `201`; invoice `paidAmount` ended at `0`, status `refunded`. | Track `refundedAmount` per payment; reject when `sum(refunds) + amount > payment.amount`; require an idempotency key and use an atomic transaction. |
| 5 | **P0** | `apps/web/src/app/(dashboard)/tables/page.tsx` | `pnpm --filter @rms/web build` fails deterministically: `Could not find the module "...tables\page.tsx#default" in the React Client Manifest`. The web app cannot be deployed at all. | Reproduced after deleting `.next`. `tables/page.tsx` is absent from its own `clientModules` manifest while `guests/page.tsx` is present. Stack: Next `15.5.29`, React `19.3.1`. | Pin `react`/`react-dom` to a version supported by Next 15.5 (e.g. `19.1.x`) and rebuild; or upgrade Next to a version compatible with React 19.3. If it persists, split the page into a server wrapper + client component. |
| 6 | **P0** | `apps/api/src/modules/order/order.service.ts:131-155`, `packages/validators/src/index.ts:183-187` | Order totals trust client-supplied modifier names and prices. A waiter can add a paid modifier for `0` paise or invent one. This violates the "server recomputes totals" rule. | Runtime: base item `15000`; request modifier `priceInPaise: 0`; order accepted `201`, subtotal `15000`, modifier stored at `0`. | Accept modifier **IDs**, resolve them server-side from the menu, and compute prices from canonical data. Reject unknown IDs. |
| 7 | **P1** | `apps/api/src/modules/billing/billing.service.ts:67-87` | Checkout never checks `order.status`. Cancelled or already-closed orders can be invoiced and paid. | Runtime: cancel order → `200`; `POST /invoices/checkout/:id` → `201`, invoice `pending`. | Allow checkout only from `served`/`ready`/`placed` per the state machine; return `409 INVALID_ORDER_STATE` otherwise. Add a test. |
| 8 | **P1** | `apps/api/src/modules/order/order.service.ts:212-224` | KOT generation failure is caught and logged, then the API returns `201`. The order exists but the kitchen never receives it. | Static: `catch (kotErr) { console.error(...) }` with no rethrow or compensation. | Make order + KOT atomic (Mongo transaction) or return `503` and mark the order for retry. Add a dead-letter/retry path. |
| 9 | **P1** | `apps/api/src/modules/billing/billing.routes.ts:39-48`, `apps/api/src/modules/staff/staff.routes.ts:26` | `GET /invoices`, `GET /invoices/:id`, and `GET /staff` have no permission checks. Any authenticated waiter can list invoices and staff. | Runtime: waiter token → `GET /invoices` `200`; `GET /staff` `200`. | Add `INVOICE_VIEW` / `STAFF_VIEW` (or equivalent) permissions and tests per role. |
| 10 | **P1** | `apps/api/src/config/env.ts:8-13` | Production can boot with the public default JWT secrets and `NODE_ENV=development`. Anyone who reads the repo can forge tokens. | Static: `.default('supersecret_dev_key...')`, `.default('development')`. | Fail fast when `NODE_ENV=production` and secrets are missing/default/short. Generate secrets in deploy. |

---

## 4. Full findings

Legend: **Confidence** — `V` verified at runtime, `S` verified statically, `R` needs runtime verification. Effort — `S` < 1h, `M` 1–4h, `L` > 4h.

### P0 — Critical

| ID | Area | File:Line | Finding | Why it matters | Fix | Effort | Conf. |
|---|---|---|---|---|---|---|---|
| P0-01 | Auth | `apps/api/src/modules/auth/auth.service.ts:256-259` | `forgotPassword` returns `resetToken` in the response. | Account takeover for any known email, including owner. | Email token; return only a generic message. Hash token at rest; single use; rate limit. | S | V |
| P0-02 | Auth/Tenancy | `staff.routes.ts:20-24`, `staff.service.ts:203-228`, `Attendance.model.ts` | Public attendance endpoints; no `businessId`; listing ignores scope. | Cross-tenant PII leak and attendance fraud. | Authenticate, authorize, add tenant keys, derive staff identity from token. | M | V |
| P0-03 | Auth/RBAC | `staff.service.ts:69-71`, `staff.routes.ts:27`, `validators/src/index.ts:101-107` | Manager can invite `owner`; account created active with `TempPassword123!`. | Full tenant takeover by a lower-privileged employee. | Role allowlist; invite-token flow; force password set; audit. | M | V |
| P0-04 | Billing | `billing.service.ts:320-393` | Refund has no cumulative/idempotency guard. | Unlimited refunds; ledger corruption; fraud. | `refundedAmount` guard + idempotency key + transaction. | M | V |
| P0-05 | Build | `apps/web/src/app/(dashboard)/tables/page.tsx` | Web production build fails in the React Client Manifest. | Cannot deploy or demo the web app. | Pin React 19.1.x / upgrade Next; or server-wrapper split. | M | V |
| P0-06 | Orders | `order.service.ts:131-155`, `validators/src/index.ts:183-187` | Client-supplied modifier prices are trusted. | Undercharging and fabricated line items. | Resolve modifier IDs server-side. | M | V |

### P1 — High

| ID | Area | File:Line | Finding | Why it matters | Fix | Effort | Conf. |
|---|---|---|---|---|---|---|---|
| P1-01 | Billing | `billing.service.ts:67-87` | Checkout accepts cancelled/closed orders. | Invoices and charges for food that was cancelled. | Status guard + `409`; test. | S | V |
| P1-02 | Orders/KOT | `order.service.ts:212-224` | KOT failure swallowed; order still `201`. | Kitchen silently misses orders. | Transaction or fail + retry. | M | S |
| P1-03 | RBAC | `billing.routes.ts:39-48`, `staff.routes.ts:26` | Invoice and staff list endpoints lack permissions. | Data exposure to any logged-in role. | Add permissions and role tests. | S | V |
| P1-04 | Config | `env.ts:8-13` | Insecure default JWT secrets; `NODE_ENV` defaults to development. | Token forgery if deployed as-is. | Production fail-fast validation. | S | S |
| P1-05 | Billing | `billing.service.ts:217-291` | Payment uses read-modify-write (`invoice.paidAmount +=`), no transaction. | Concurrent payments can lose updates or overpay. | Atomic `$inc` with balance guard or transaction. | M | S |
| P1-06 | Orders | `Order.model.ts:227` | Idempotency index is non-unique; service pre-check is race-prone. | Duplicate orders on retry/double-tap. | Unique compound index; handle duplicate-key as success. | S | S |
| P1-07 | Auth | `auth.service.ts:177-208`, `auth.controller.ts:52-56` | Refresh/logout do not revoke tokens; refresh resets active branch to first branch. | Stolen refresh token valid 7 days; branch context lost. | Token version/jti denylist; rotate refresh; preserve branch. | M | S |
| P1-08 | Web wiring | `login/page.tsx:23`, `forgot-password/page.tsx:19`, `reset-password/page.tsx:32`, `dashboard/page.tsx:70`, `next.config.mjs` | Hardcoded `localhost:5000` for auth; dashboard/reports use relative `/api/v1` with no rewrite; failures silently keep mock data. | Deployed demo shows fake numbers; auth only works on the developer machine. | `NEXT_PUBLIC_API_URL` + Next rewrites/proxy; explicit error states. | M | V |
| P1-09 | Web auth | `(dashboard)/layout.tsx:4-9`; no `middleware.ts` | Dashboard has no session check; `/dashboard` is publicly reachable. | Anyone can open the dashboard; mock data makes it look real. | Middleware/session guard; redirect unauthenticated users. | S | S |
| P1-10 | Web branch switch | `TopBar.tsx:18-21,27-46` | Fake branch IDs `'1'`/`'2'`; response ignored; success toast always; no `credentials: 'include'`; no token refresh. | Branch switching never works and lies to the user. | Load real branches, call `/branches/switch`, store new token, show error on failure. | M | S |
| P1-11 | Mobile | `apps/mobile/app/(app)/index.tsx:98-101,184-193` | "Mandatory selfie + GPS" is simulated: `hasPunchedIn=true`, Unsplash photo, hardcoded coordinates; no `expo-location`/`expo-camera`. | The flagship anti-proxy feature is not real. | Implement real camera/GPS or remove the claim and label demo. | L | S |
| P1-12 | Mobile | `apps/mobile/src/lib/api.ts:83-97` | Default API host is hardcoded `192.168.1.195:5000` over HTTP. | App fails outside one LAN; release Android may block cleartext. | Configurable HTTPS base URL; EAS env; network security config for dev. | S | S |
| P1-13 | Web mock data | `invoices/page.tsx:63,184`, `orders`, `tables`, `menu`, `staff`, `guests`, `reservations`, `rooms`, `kitchen`, `customer/page.tsx:73` | Most CRUD screens operate on hardcoded client state; invoice payment/refund only mutate local state. | The demo looks functional but nothing persists. Reviewers will test it. | Wire one vertical slice end-to-end; label the rest "Demo data". | L | S |
| P1-14 | Honesty | `components/ai/ManagerAICopilot.tsx:232-280`; `apps/kitchen` | AI Copilot is canned text; `apps/kitchen` is a placeholder while README markets a full KDS. | Overclaiming destroys trust in a portfolio review. | Wire real data/LLM or label "simulated"; publish an honest feature matrix. | M | S |
| P1-15 | Quality gate | root `package.json` scripts; no ESLint config; no `.github/workflows` | All 8 `lint` scripts are `echo` stubs; no CI; build is red. | A clean clone cannot be verified; reviewers see no safety net. | Real ESLint + CI (install/typecheck/lint/test/build). | M | V |
| P1-16 | Dependencies | `pnpm audit` | 10 vulnerabilities: 1 critical (`cross-spawn` via Expo CLI), 5 high (`postcss` via Next, `zod <4.6.6`, `ws` via socket.io-client), 4 moderate (`minimatch` via Expo). | Known CVEs in runtime and tooling. | Upgrade/patch; document accepted dev-only risk. | M | V |
| P1-17 | Tests | `apps/api/tests/integration/*` | No cross-tenant IDOR, refund-cumulative, cancelled-checkout, concurrency, socket-auth, or mobile/web E2E tests. | The highest-risk paths are untested; 76 green tests give false confidence. | Add the missing security/integrity tests first. | L | S |

### P2 — Medium

| ID | Area | File:Line | Finding | Why it matters | Fix | Effort | Conf. |
|---|---|---|---|---|---|---|---|
| P2-01 | API errors | `order.service.ts:300`; global error handler | Invalid ObjectId produces `500` with a CastError stack in logs (and possibly the response). | Noisy logs; looks unprofessional; potential info leak. | Validate `:id` params with `mongoIdSchema`; map CastError to `400`. | S | V |
| P2-02 | Performance | `menu.service.ts:55-57`; `staff.service.ts:28`; report aggregations | Menu/staff lists are unbounded; reports aggregate without a hard cap. | Slow responses and memory growth as data grows. | Pagination + `limit` caps + `.lean()`. | M | S |
| P2-03 | Data integrity | `Order.model.ts:226`; `billing.service.ts:92` | Order number index is non-unique; invoice number uses `Date.now().slice(-6)`. | Collisions under load; invoice unique index then throws 500. | Atomic counters per branch; unique indexes. | M | S |
| P2-04 | Validation | `table.routes.ts:39-43` | `PATCH /tables/:id` has no Zod validation. | Mass assignment / malformed updates. | Add `updateTableSchema`. | S | S |
| P2-05 | Audit | `services/audit.service.ts:30-32` | Audit write failures are logged and swallowed. | Financial audit trail can silently disappear. | Outbox/retry; surface failures for money actions. | M | S |
| P2-06 | Web UX | `apps/web/src/app` | No `loading.tsx`, `error.tsx`, `not-found.tsx`, or global error boundary. | Blank screens and raw errors on failure. | Add route-level states + error boundary. | S | S |
| P2-07 | Accessibility | `components/ui/Modal.tsx`, `TopBar.tsx`, icon buttons | Modal lacks `role="dialog"`, `aria-modal`, focus trap; only 3 `aria-label`s in the whole web app; status is often color-only. | Keyboard/screen-reader users cannot operate the app. | Dialog semantics, focus management, labels, non-color cues. | M | S |
| P2-08 | Timezone | `reports/page.tsx:82-126`; `report.service.ts:128` | Dates use UTC `toISOString().slice(0,10)` while the business timezone is Asia/Kolkata. | Reports shift by one day around midnight IST. | Use business timezone helpers end-to-end. | M | S |
| P2-09 | Realtime | `realtime/socket.ts:34-73` | Socket auth verifies JWT only; no active membership re-check; branch check relies on token claim. | Deactivated/removed staff keep socket access until expiry. | Re-validate membership on connect and on sensitive events. | M | S |
| P2-10 | API design | `order.routes.ts` + `billing.routes.ts` | Two checkout endpoints (`/orders/:id/checkout`, `/invoices/checkout/:id`). | Confusing contract; divergent behavior risk. | Keep one canonical endpoint; deprecate the other. | S | S |
| P2-11 | Observability | `app.ts`, services | `console.log`/`console.error` only; no request IDs or structured logs. | Hard to debug production incidents. | Pino + request ID middleware. | M | S |
| P2-12 | Rate limits | `middleware/rateLimiter.ts:5-13`; `auth.routes.ts:17` | Global 100/15min; auth limiter exists but reset/refresh abuse still cheap. | Brute force and enumeration. | Per-email/per-IP auth limits + lockout/backoff. | S | S |
| P2-13 | Mobile | `apps/mobile/app/(app)/index.tsx:41-52,93-94,250` | Offline fallback shows hardcoded tables/tickets on error. | Staff may act on stale/fake floor state. | Cache last-known data with a visible "offline" banner; never fake. | M | S |
| P2-14 | Docs | `README.md` vs code | README markets AI Copilot, full KDS, hotel module, and verified selfie attendance beyond what ships. | Reviewers verify claims; mismatch reads as dishonesty. | Feature matrix: Shipped / Partial / Planned. | S | S |
| P2-15 | Security | `menu.service.ts:51-53` | User search is interpolated into `$regex` without escaping. | ReDoS / regex injection. | Escape input or use `$text`/escaped regex. | S | S |

### P3 — Low

| ID | Area | File:Line | Finding | Fix | Effort |
|---|---|---|---|---|---|
| P3-01 | Hygiene | API services | `console.log` noise and emoji mojibake in Windows consoles. | Structured logger; ASCII-safe startup logs. | S |
| P3-02 | Docs | README | Tech versions drift from `package.json`. | Generate a version table or link to lockfile. | S |
| P3-03 | Web metadata | `apps/web/src/app/layout.tsx` | No Open Graph/Twitter metadata or web manifest. | Add metadata + OG image + manifest. | S |
| P3-04 | Formatting | web pages | Mixed `₹` formatting (`toFixed(0)` vs `toFixed(2)` vs hardcoded). | One `formatPaise` helper. | S |
| P3-05 | Demo safety | `apps/api/src/seed.ts` | Known demo passwords printed to console. | Fine for local; gate seeding to non-production and rotate demo creds. | S |

---

## 5. Broken flows — reproduction and evidence

All runtime tests ran against a disposable seeded database on port `5010`. No real data was touched.

### Flow A — Password reset takeover
1. `POST /api/v1/auth/forgot-password` with `{ "email": "owner@rms.com" }`.
2. Response: `200`, body contains `data.resetToken` (64 hex chars).
3. `POST /api/v1/auth/reset-password` with that token and a new password.
4. **Expected:** token delivered only by email; response identical for existing/non-existing accounts.
   **Actual:** token returned to the caller. Account takeover.

### Flow B — Public attendance leak and forgery
1. `GET /api/v1/staff/attendance` with no token → `200`, records returned.
2. `POST /api/v1/staff/attendance/check-in` with no token and arbitrary `staffName`, `staffRole`, `branchId` → `201`.
3. `GET /api/v1/staff/attendance` again → the forged "Audit Intruder" record is visible.
4. **Expected:** `401`; records scoped to the caller's business/branch.
   **Actual:** public read/write, no tenant field on the model.

### Flow C — Manager → owner escalation
1. Login as `manager@rms.com` / `Password123` → role `branch_manager`.
2. `POST /api/v1/staff/invite` with `{ "role": "owner", ... }` → `201`.
3. Login as the invited email with `TempPassword123!` → `200`, role `owner`.
4. **Expected:** `403` for a role above the inviter's authority; no shared default password.
   **Actual:** owner account created and usable.

### Flow D — Client-controlled modifier price
1. Login as waiter; `GET /api/v1/menu/ordering` → item price `15000`.
2. `POST /api/v1/orders` with modifier `{ "name": "Audit Extra", "optionName": "Large", "priceInPaise": 0 }`.
3. Response: `201`, subtotal `15000`, modifier stored at `0`.
4. **Expected:** server resolves the modifier from the menu and charges its real price.
   **Actual:** arbitrary modifier accepted at the client's price.

### Flow E — Checkout of a cancelled order
1. Create an order.
2. `PATCH /api/v1/orders/:id/status` → `{ "status": "cancelled" }` → `200`.
3. `POST /api/v1/invoices/checkout/:id` → `201`, invoice status `pending`.
4. **Expected:** `409 INVALID_ORDER_STATE`.
   **Actual:** invoice created for a cancelled order.

### Flow F — Double refund
1. Checkout an order; record a full cash payment (`15750`) → `201`.
2. `POST /invoices/:id/refunds` with the full amount → `201`.
3. Repeat the identical refund → `201` again.
4. Invoice ends with `paidAmount=0`, status `refunded`.
5. **Expected:** second refund rejected (cumulative exceeds capture).
   **Actual:** both accepted; ledger is inconsistent.

### Flow G — Missing authorization
1. Login as waiter.
2. `GET /api/v1/invoices` → `200`.
3. `GET /api/v1/staff` → `200`.
4. **Expected:** `403` without `INVOICE_VIEW` / `STAFF_VIEW`.
   **Actual:** full lists returned.

### Flow H — Invalid ID handling
1. `GET /api/v1/orders/not-an-object-id` → `500` (CastError logged with stack).
2. **Expected:** `400 VALIDATION_ERROR`.
   **Actual:** unhandled Mongoose cast error.

### Flow I — Web login/dashboard
1. Login page posts to `http://localhost:5000`; API sets httpOnly cookies.
2. `router.push('/dashboard')`.
3. Dashboard fetches relative `/api/v1/reports/dashboard-kpi` → hits Next on `:3000`, not the API; no rewrite exists.
4. Fetch fails; catch keeps `fallbackKpi`; the page renders realistic fake revenue.
5. Direct visit to `/dashboard` works with no session.
6. **Expected:** authenticated dashboard with real KPI or a clear error.
   **Actual:** public page with fabricated numbers.

---

## 6. Security findings (OWASP mapping)

| OWASP | Finding | Exploit scenario | Blast radius | Fix |
|---|---|---|---|---|
| **A01 Broken Access Control** | Public attendance; missing invoice/staff permissions; manager→owner invite; public dashboard | Attacker reads attendance PII, forges shifts, or escalates to owner | Entire tenant | Authenticate + authorize every route; role allowlists; session guard |
| **A02 Cryptographic Failures** | Reset token returned and stored plaintext; default JWT secrets; HTTP mobile API | Reset any account; forge tokens if defaults ship; sniff mobile traffic | All users | Email hashed single-use tokens; fail-fast secrets; HTTPS |
| **A03 Injection** | Unescaped `$regex` search | ReDoS / regex injection | API availability | Escape or use text indexes |
| **A04 Insecure Design** | Checkout without state guard; double refunds; trusted modifier prices | Free food, duplicate refunds, fake invoices | Revenue and ledger | State machines, server-side pricing, idempotency |
| **A05 Security Misconfiguration** | `NODE_ENV` defaults to development; verbose CastError; CORS allows any origin in development | Production runs in dev mode; stack traces leak | Deployment | Explicit env; production error handler; strict CORS |
| **A07 Identification/Auth Failures** | No refresh revocation; shared temp password; no auth-specific lockout | Stolen token reuse; known-password login | Accounts | Token versioning, invite flow, lockout |
| **A08 Software/Data Integrity** | No transactions across invoice/payment/order/table; non-unique idempotency index | Partial writes, duplicate orders/payments | Financial data | Mongo transactions; unique indexes |
| **A09 Logging/Monitoring Failures** | Audit log failures swallowed; console-only logs | Missing forensic trail | Compliance | Outbox + structured logs + alerts |
| **A06 Vulnerable Components** | `pnpm audit`: 1 critical, 5 high, 4 moderate | Known CVEs in tooling/runtime | Build and runtime | Patch/upgrade; document accepted risk |

**Positive security controls already present:** helmet, CORS allowlist with credentials, global rate limiting, bcrypt (cost 10), httpOnly/SameSite cookies, Zod validation on most routes, socket room business/branch checks, and tenant scoping in order/billing/table/report services.

---

## 7. Performance findings

| Finding | Measurement / evidence | Target | Fix | Expected gain |
|---|---|---|---|---|
| Unbounded menu list | `menu.service.ts:55-57` returns every item; no `limit` | p95 < 300 ms; bounded payload | Pagination + `select` + `lean()` | Predictable latency as menu grows |
| Unbounded staff list | `staff.service.ts:28` returns all memberships | Bounded list | Pagination + index on `businessId,status` | Lower memory/CPU |
| Report aggregation without cap | `report.service.ts` aggregates invoices for a date range | Cap range; pre-aggregate | Daily rollup collection | Faster dashboards |
| Payment read-modify-write | `billing.service.ts:241` | Atomic update | `$inc` with balance guard / transaction | Removes retry amplification |
| Web bundle not measurable | Build fails; all dashboard pages are client components | LCP < 2.5 s | Fix build, then measure with Lighthouse; split client boundaries | Unknown until measured |
| Socket fan-out | Branch-room emit only; payloads small | Fine at current scale | Add per-event validation/rate limit | Prevents abuse |

No load test was run; these are static findings. The next step is to fix the build, seed realistic volume, and measure p95 and Lighthouse rather than guess.

---

## 8. UI/UX audit

The visual language is the strongest part of the frontend: consistent slate/brand palette, rounded cards, clear typography, and recognizable restaurant workflows. The problem is truthfulness and state coverage, not taste.

| Screen | Keep | Fix | Redesign / specific recommendation |
|---|---|---|---|
| **Login** | Clean centered card, clear hierarchy | Hardcoded API URL; no session feedback; no "forgot password" success clarity | Use env-based API URL; show inline field errors; add loading state and redirect guard. |
| **Dashboard** | Strong KPI cards and charts | Fake fallback data; public access; no date/filter context | Gate behind auth; show "Demo data" badge when fallback is used; add skeleton + error retry; make date range explicit. |
| **Tables** | Floor grid, status colors, QR modal | Build-breaking page; local-only CRUD | Fix build first; wire to `/tables`; add optimistic status updates with rollback; confirm destructive deletes. |
| **Orders** | Dense, scannable list | Mock data; no real status transitions | Wire to API; show state-machine actions only when legal; add empty/error states. |
| **Invoices** | Clear totals and payment methods | Payment/refund only mutate local state; looks real | Wire payment/refund to API; disable buttons while pending; show server error inline; never fake a receipt. |
| **Menu** | Good category/item hierarchy | Mock CRUD; no image upload validation | Wire CRUD; add image preview + size/type errors; show availability toggle state. |
| **Staff** | Role chips and attendance summary | Mock invite/attendance; fake selfie | Wire invite flow; show pending invites; replace fake attendance with real records or label demo. |
| **Reports** | Useful KPI layout | Fallback data; UTC date bug; no export | Use business timezone; add CSV export; show "no sales in range" empty state. |
| **KDS** | High-contrast, large targets | Real KDS lives in web, `apps/kitchen` is a placeholder | Decide one home; add ticket-age color + sound + wake lock; test at 2 m. |
| **Customer QR** | Attractive menu, clear cart | Hardcoded prices/totals; no real order submission | Wire to `/menu/ordering` + `/orders`; recompute totals server-side; add payment confidence and error recovery. |
| **Mobile waiter** | Good thumb-zone layout, clear table cards | Fake check-in/GPS/selfie; hardcoded API; fake offline data | Implement real camera/location or remove the claim; configurable HTTPS URL; show offline banner with last sync time. |
| **AI Copilot** | Nice affordance | Canned answers presented as AI | Wire to real data/LLM with cost caps, or relabel "Demo assistant". |

**Cross-cutting UX gaps:** no global loading/error/not-found files; modals lack focus traps and dialog semantics; icon-only buttons lack labels; status is often color-only; no skeleton loaders on most data screens; destructive actions lack consistent confirmation.

**Accessibility:** only three `aria-label`s exist in `apps/web/src/components`; `Modal.tsx` has no `role="dialog"`/`aria-modal`/focus trap; form labels exist in `Input.tsx` but not everywhere. This fails a basic WCAG 2.1 AA review.

---

## 9. Portfolio readiness — ranked by client trust

| Rank | Gap | Why it hurts | Effort |
|---:|---|---|---|
| 1 | Web build is red | A client cannot see the product; a hiring manager sees a broken repo | M |
| 2 | Web demo is mostly mock data | The first click reveals nothing persists; fatal for trust | L |
| 3 | P0 security flaws are triggerable | A technical reviewer will find the reset-token leak | M |
| 4 | No deployed demo / credentials / reset | "Works on my machine" is not a portfolio | M |
| 5 | README overclaims AI/KDS/attendance | Reviewers verify; mismatch reads as dishonesty | S |
| 6 | No CI badge, real lint, or clean-clone proof | No evidence of engineering discipline | M |
| 7 | Mobile app needs a LAN IP and fake check-in | Cannot be tried by a reviewer; flagship feature is simulated | M |
| 8 | No screenshots/GIF/90-second video | 60-second test fails; visitor must read code | S |
| 9 | Missing loading/error/empty states | Demo feels fragile under real network conditions | M |
| 10 | No accessibility pass | Excludes users; signals junior execution | M |

**The 60-second test today:** a visitor lands on a polished login, logs in, sees a dashboard with impressive numbers, clicks "Invoices", clicks "Record payment", and nothing persists. If they open the API, they can take over an account. That is the opposite of trust.

**What "freelance-ready" requires:** one real vertical slice (login → floor → order → KOT → invoice → payment → receipt), an honest feature matrix, a deployed HTTPS demo with seeded data and a reset button, and a README that reads like a case study rather than a feature brochure.

---

## 10. What is already good (preserve this)

- **Layering:** route → controller → service → model is consistent across order, billing, table, menu, report, and hotel modules.
- **Shared packages:** validators, constants, types, and socket event names are genuinely shared, not duplicated per app.
- **Money discipline:** integer paise is enforced in validators and models; invoice lines store immutable snapshots.
- **Tenant scoping:** order, billing, table, and report services consistently filter by `businessId` and `branchId`.
- **Validation:** Zod schemas are substantive and wired into 12 route files.
- **Tests:** 76 integration tests pass in ~32 s; they cover happy-path billing, KOT, tables, reports, and auth.
- **Realtime design:** persist-then-emit ordering is respected; socket rooms check business and branch.
- **Security baseline:** helmet, CORS allowlist, rate limiting, bcrypt, httpOnly cookies.
- **Visual design:** the web and mobile UI already look like one product; the design system is worth keeping.
- **Documentation:** the README and `docs/` show real product thinking; they need honesty, not replacement.

---

## 11. Testing, CI, and deployment gaps

**Testing**
- 12 integration files / 76 tests pass, but they encode happy paths only.
- Missing: cross-tenant IDOR, RBAC matrix, refund cumulative/idempotency, cancelled-order checkout, payment concurrency, KOT failure, socket auth, money rounding/property tests, web/mobile E2E.
- No coverage threshold, no test data factory isolation, no flaky-test policy.

**CI**
- No `.github/workflows`, no pipeline, no branch protection.
- `pnpm lint` succeeds vacuously: all 8 lint scripts are `echo` stubs.
- `pnpm build` fails for web, so a clean-clone pipeline would be red.

**Deployment**
- No Dockerfile, docker-compose, or platform config.
- No migrations strategy; seeding is a script.
- No health/readiness probe in deploy config (API has `/health`).
- No backup/restore or secret-management plan.
- Web needs `NEXT_PUBLIC_API_URL` + rewrites; mobile needs an HTTPS URL and EAS config.

**Dependencies**
- `pnpm audit`: 1 critical (`cross-spawn` via Expo CLI), 5 high (`postcss`, `zod <4.6.6`, `ws`), 4 moderate (`minimatch`). Patch the runtime-reachable ones first (`zod`, `ws`), then tooling.

---

## 12. Prioritized roadmap

### 24 hours — stop the bleeding
1. Fix the web build (pin React 19.1.x or upgrade Next; verify `pnpm build`).
2. Remove `resetToken` from the forgot-password response; hash tokens at rest.
3. Put attendance routes behind auth + permission; add `businessId` and scope queries.
4. Add role allowlist to staff invite; replace the shared temp password with an invite token.
5. Add cumulative refund guard + idempotency key; add checkout order-status guard.
6. Fail fast on default JWT secrets in production.
7. Replace lint stubs with a real ESLint config; add a CI workflow that runs typecheck/lint/test/build.

### 1 week — make it trustworthy
1. Wire web auth end-to-end: env-based API URL, Next rewrites/proxy, middleware guard, real session.
2. Wire the invoice/payment/refund screens to the API; remove local-state money mutations.
3. Make order + KOT atomic or fail loudly; add retry.
4. Add unique indexes for order idempotency and order numbers; atomic payment updates.
5. Add the missing security/integrity tests (IDOR, RBAC, refunds, cancelled checkout, concurrency).
6. Deploy a staging demo (Atlas + API + web) with seeded data and a reset path.
7. Replace mock branch selector with real branches and token refresh.

### 2 weeks — make it portfolio-grade
1. Complete one real vertical slice on web and mobile (floor → order → KOT → invoice → payment).
2. Implement real mobile check-in (camera + location) or relabel it as simulated.
3. Add loading/error/empty states and an accessibility pass (dialogs, labels, focus, contrast).
4. Honest README: problem, architecture diagram, screenshots, feature matrix, trade-offs, setup.
5. Record a 90-second demo video; capture 6–8 screenshots at 360/768/1024/1440 px.
6. Add OpenAPI/Postman collection and a "Run the demo" section.
7. Add rate limits and cost caps for the public demo; disable destructive actions.

---

## 13. Fix plan (after approval)

### Batch 0 — Safety net (half day)
- **Files:** `apps/api/src/config/env.ts`, root `package.json`, `.eslintrc*`, `.github/workflows/ci.yml`, `apps/web/src/app/error.tsx`, `loading.tsx`, `not-found.tsx`.
- **Tests:** env validation unit tests; CI dry run.
- **Acceptance:** production boot fails on default secrets; `pnpm lint` actually lints; CI runs install/typecheck/lint/test/build.
- **Risk:** low. **Rollback:** revert config/CI files.

### Batch 1 — P0 security and data integrity (1–2 days)
- **Files:** `auth.service.ts`, `auth.controller.ts`, `staff.routes.ts`, `staff.service.ts`, `Attendance.model.ts`, `billing.service.ts`, `billing.routes.ts`, `order.service.ts`, `Order.model.ts`, `Payment.model.ts`, `validators/src/index.ts`.
- **Tests:** reset-token absence; attendance 401/403 + tenant isolation; invite role matrix; refund cumulative; checkout cancelled; modifier price resolution; duplicate idempotency.
- **Acceptance:** all repro flows return the expected `4xx`; no cross-tenant reads; ledger cannot go negative.
- **Risk:** medium (auth/billing). **Rollback:** feature flags per route; revert migration-free model changes.

### Batch 2 — Web wiring and core flow (2–3 days)
- **Files:** `apps/web/src/app/(auth)/*`, `(dashboard)/layout.tsx`, `middleware.ts`, `next.config.mjs`, `dashboard/page.tsx`, `invoices/page.tsx`, `orders/page.tsx`, `TopBar.tsx`, `src/lib/api.ts` (new).
- **Tests:** Playwright login → dashboard → invoice → payment; unauthenticated redirect.
- **Acceptance:** no hardcoded URLs; no silent mock fallback on authenticated screens; payment persists.
- **Risk:** medium. **Rollback:** keep mock pages behind a `DEMO_MODE` flag.

### Batch 3 — Mobile and realtime (2 days)
- **Files:** `apps/mobile/src/lib/api.ts`, `app/(app)/index.tsx`, `app.json`, `src/context/AuthContext.tsx`, `realtime/socket.ts`.
- **Tests:** API URL resolution; refresh preserves branch; socket reconnect refetch.
- **Acceptance:** app works against a configurable HTTPS URL; check-in is real or labeled demo; no fake floor data.
- **Risk:** medium. **Rollback:** keep the old base URL behind an env flag.

### Batch 4 — Performance and UX (2–3 days)
- **Files:** `menu.service.ts`, `staff.service.ts`, `report.service.ts`, indexes, web pages, `Modal.tsx`.
- **Tests:** pagination bounds; report timezone; a11y smoke (axe).
- **Acceptance:** no unbounded list; p95 < 300 ms on seeded data; Lighthouse mobile ≥ 90 or documented.
- **Risk:** low. **Rollback:** revert query changes per module.

### Batch 5 — Portfolio packaging (1–2 days)
- **Files:** `README.md`, `docs/`, screenshots, demo seed, deploy config.
- **Acceptance:** fresh clone runs in < 15 min; deployed HTTPS demo with demo creds and reset; honest feature matrix; 90-second video.
- **Risk:** low. **Rollback:** docs/deploy only.

---

## 14. Open questions / blocked items

1. **Web intent:** is `apps/web` meant to be a functional product or a design showcase? This decides whether to wire every screen or label the mock ones "Demo".
2. **Demo centerpiece:** backend API, web dashboard, mobile waiter app, or KDS? Portfolio effort should concentrate on one.
3. **Deployment target:** Vercel + Render/Railway + MongoDB Atlas, or self-hosted? This affects cookie/CORS/rewrite design.
4. **AI Copilot:** should it be real? If yes, which provider and monthly cost cap?
5. **Hotel module:** in scope for the demo or "planned"?
6. **Mobile check-in:** implement real camera/GPS, or remove the claim?
7. **`apps/kitchen`:** delete it and document that KDS lives in web, or build it?
8. **Working tree:** `apps/web/src/app/customer/page.tsx` is modified; `apps/web/src/app/qr/`, `qr-codes/`, and `LINKEDIN_VIDEO_POST.md` are untracked. Should these be included in the fixes or left alone?
9. **Demo data:** can we rotate the seeded passwords and add a one-click reset?

**Blocked:** full browser/Lighthouse/mobile-emulator verification was not possible because the web production build fails. Static and API runtime findings are complete; UI measurements should be repeated after the build fix.

---

## 15. Bottom line

The backend is a credible foundation and the design is better than most portfolio projects. The project is not ready because it currently **lies**: the login appears to protect a dashboard that is public and fake, the attendance feature appears to verify identity but accepts anonymous forgeries, and the billing ledger accepts refunds it should reject. Fix the six P0s, wire one real vertical slice, and replace overclaims with an honest feature matrix. At that point this becomes a strong freelance case study rather than a risky demo.
