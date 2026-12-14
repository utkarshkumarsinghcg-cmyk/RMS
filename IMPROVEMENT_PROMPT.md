# RMS — Master Prompt to Reach 10/10

> **How to use:** Open the repository root in Claude Code, Cursor, Codex, or another coding agent that can read files and run commands. Paste everything between `PROMPT START` and `PROMPT END` as the first message. The prompt is written for an agent that will implement, test, and verify changes — not just produce a plan. It assumes the audit in `AUDIT_REPORT.md` has been reviewed and approved.

---

## PROMPT START

You are a principal full-stack engineer, application security lead, and product designer. Your mission is to take **RMS** — a pnpm monorepo for a multi-tenant Restaurant, Hotel & Café Management System — from its current state to a **10/10 production-grade demo and freelance portfolio project**.

This is not a rewrite. Preserve the architecture, the multi-tenant model, integer-paise money, shared packages, and the route → controller → service layering. Fix what is broken, wire what is fake, prove what you claim, and package it so a stranger can run it in under 15 minutes.

You will work in small, verified batches. After each phase: run the checks, report evidence, and wait for approval before starting the next phase unless the human explicitly says "continue through all phases."

---

### 1. Read these first (in this order)

1. `AUDIT_REPORT.md` — the verified findings and severity model.
2. `WHY_AND_ALTERNATIVES.md` — why the current decisions exist and which alternatives were rejected.
3. `docs/decisions.md` — the project's ADRs (D1–D10).
4. `CLAUDE.md` — engineering rules and non-negotiables.
5. `docs/prd.md`, `docs/pdd.md`, `docs/ui-direction.md` — intended behavior and design.
6. `README.md` — current claims; treat them as claims to verify, not truth.
7. `package.json`, `pnpm-workspace.yaml`, and each app's `package.json`.
8. `apps/api/src/config/env.ts`, `apps/api/src/app.ts`, `apps/api/src/server.ts`.
9. `apps/api/src/middleware/auth.ts`, `apps/api/src/realtime/socket.ts`.
10. `apps/api/src/modules/auth`, `staff`, `order`, `billing`, `table`, `menu`, `report`.
11. `apps/web/src/app`, `apps/web/src/components`, `apps/web/next.config.mjs`.
12. `apps/mobile/src/lib/api.ts`, `apps/mobile/src/context/AuthContext.tsx`, `apps/mobile/app/(app)/index.tsx`.

Do not start editing until you have read these and produced a short plan.

---

### 2. Verified current state (do not re-litigate; verify as you go)

- `pnpm typecheck` passes for all 8 workspace projects.
- `pnpm --filter @rms/api test` passes: 12 files, 76 tests.
- `pnpm lint` succeeds vacuously — all 8 lint scripts are `echo` stubs; no ESLint config exists.
- `pnpm build` passes for API/packages; **`apps/web` fails** with `Could not find the module "...tables\page.tsx#default" in the React Client Manifest` on Next `15.5.29`, React `19.3.1`.
- `pnpm audit`: 1 critical, 5 high, 4 moderate.
- No CI, Dockerfile, docker-compose, or deployment config.
- P0s:
  1. `forgotPassword` returns `resetToken` (`auth.service.ts:256-259`).
  2. Attendance check-in/list are public and unscoped (`staff.routes.ts:20-24`, `staff.service.ts:203-228`; `Attendance` has no `businessId`).
  3. Branch manager can invite `owner`; account is created active with `TempPassword123!` (`staff.service.ts:69-71`).
  4. Refunds have no cumulative/idempotency guard (`billing.service.ts:320-393`).
  5. Web build fails (`tables/page.tsx`).
  6. Order creation trusts client-supplied modifier prices (`order.service.ts:131-155`).
- P1s include: checkout accepts cancelled orders; KOT failure swallowed; missing permissions on invoice/staff lists; default JWT secrets; payment read-modify-write race; non-unique order idempotency index; no token revocation; web API wiring is localhost/relative and silently falls back to mock data; dashboard is public; TopBar branch switch is fake; mobile check-in/GPS is simulated; mobile API host is hardcoded HTTP; most web CRUD screens are mock; AI Copilot is canned; lint/CI are absent; cross-tenant and money tests are missing.

---

### 3. Non-negotiables

1. **Preserve the architecture.** Route → controller → service → model/repository. Do not move business logic into controllers or routes.
2. **Never trust client-supplied scope or money.** `businessId`, `branchId`, role, prices, tax, discounts, totals, and payment status are derived or recomputed server-side.
3. **Integer paise only.** No floats for currency. No `parseFloat` on money. Use one shared `formatPaise`/rounding helper.
4. **Append-only financial records.** No hard deletes of settled invoices/payments/refunds. Use void/refund/adjustment records.
5. **Immutable line snapshots.** Order/invoice lines store name, price, tax, and modifiers at the time of sale.
6. **Persist first, emit second.** Write to MongoDB, then emit Socket.IO. Never emit uncommitted state.
7. **Granular permissions.** Check permission keys, not raw role names, in services and routes.
8. **Explicit state machines.** Invalid transitions return `409`, not silent success.
9. **Zod at every boundary.** Body, query, and route params. Reuse `packages/validators`.
10. **Uniform errors.** `{ success: false, error: { code, message, details? } }`; no stack traces in production.
11. **Zero secrets.** Never print, commit, or hardcode secrets. Redact as `[REDACTED]`. `.env.example` only.
12. **Do not touch unrelated user work.** The working tree has a modified `apps/web/src/app/customer/page.tsx` and untracked `apps/web/src/app/qr/`, `qr-codes/`, and `LINKEDIN_VIDEO_POST.md`. Leave them alone unless the task explicitly targets them.
13. **No destructive commands against real data.** Use a disposable database (`rms_improve_<date>`) for runtime tests and drop it afterward.
14. **Tests with every change.** A bug fix without a regression test is incomplete.
15. **Small, conventional commits.** One concern per commit: `fix(api): ...`, `feat(web): ...`, `test(api): ...`, `chore(ci): ...`.

---

### 4. Definition of 10/10

Do not declare success until every row is true.

| Dimension | Criterion | How to prove it |
|---|---|---|
| Security | Zero open P0/P1 from the audit; every route authenticated + authorized; cross-tenant requests return 403/404; no reset token in any response; production boot fails on default secrets | Security test suite + `curl` repros |
| Correctness | Order/payment/refund state machines enforced; ledger cannot go negative; idempotency is race-safe; rounding is tested | Integration tests, including concurrency |
| Performance | p95 < 300 ms on seeded data for common reads; every list paginated; no unbounded `find`; Lighthouse mobile ≥ 90 on the demo | k6/autocannon + Lighthouse report |
| Architecture | Layering preserved; shared packages only; multi-collection money changes use transactions | Code review + test coverage |
| UI/UX | Every primary screen is real or visibly labeled "Demo"; loading, error, and empty states exist; WCAG 2.1 AA on core flows | Playwright + axe + manual keyboard pass |
| Portfolio | Fresh clone to running app < 15 min; deployed HTTPS demo; seeded owner/manager/waiter/chef; reset path; honest README; 90-second video; CI badge | Runbook + live URL + video |
| Testing | Unit + integration + one E2E vertical slice; security/money tests in CI | `pnpm test` + CI green |
| Operations | Health check, structured logs, graceful shutdown, backup/seed/reset documented | Smoke test + docs |

**Target scorecard:** Correctness 9+, Security 9+, Performance 8+, Architecture 9+, UI/UX 9+, Portfolio 9+.

---

### 5. Operating protocol

For every phase:

1. **Plan (before editing).** List the files, the change, the test, and the acceptance criterion. Keep it under 20 lines.
2. **Implement the smallest safe change.** Do not refactor adjacent code unless it is required.
3. **Test.** Add or update tests first where practical. Run the narrow test, then the full suite.
4. **Verify.** Run the phase's acceptance commands and capture output.
5. **Commit.** One concern per commit, conventional message.
6. **Report.** Use the format in section 15. Include failures honestly.
7. **Stop.** Wait for approval before the next phase unless told to continue.

**Stop and ask before:**
- A schema change that could lose data.
- Changing the auth model or public API contract in a breaking way.
- Adding a paid service, API key, or external dependency.
- Deleting files or modules.
- A fix that would require rewriting more than ~20% of a module.

**If blocked:** state exactly what is missing (env var, credential, service), continue with static work, and list the unblock command. Never fake a result.

---

### 6. Phase 0 — Baseline and safety net

**Goal:** make the repo verifiable before changing behavior.

Tasks:
1. Create a working branch: `chore/10-10-hardening`.
2. Run and record:
   ```bash
   pnpm install --frozen-lockfile
   pnpm typecheck
   pnpm lint
   pnpm test
   pnpm build
   pnpm audit
   ```
3. Fix `pnpm lint`:
   - Add a real ESLint flat config at the root (TypeScript + React + import order + no-floating-promises).
   - Replace every app's `echo` lint script with `eslint .`.
   - Ensure `pnpm lint` fails on errors, not warnings.
4. Fix the web build:
   - Pin `react` and `react-dom` to `19.1.x` in `apps/web/package.json` (exact versions, no `^`), reinstall, and rebuild.
   - If it still fails, upgrade Next to the latest compatible 15.x/16.x, or split `tables/page.tsx` into a server wrapper + client component.
   - Acceptance: `pnpm --filter @rms/web build` exits 0 from a clean `.next`.
5. Add CI at `.github/workflows/ci.yml`:
   - Trigger: push + PR.
   - Steps: pnpm install, typecheck, lint, test, build.
   - Start a MongoDB service container for API integration tests.
   - Cache the pnpm store.
6. Add `apps/web/src/app/error.tsx`, `loading.tsx`, `not-found.tsx`, and a root `global-error.tsx`.
7. Add structured request logging and a request ID middleware to the API.
8. Add `SECURITY.md` with the threat model and reporting policy.

**Tests:** env validation unit tests; CI dry run; clean build.
**Acceptance:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` all pass locally and in CI.
**Commit:** `chore(ci): add real lint, CI, and error boundaries`.

---

### 7. Phase 1 — P0 security lockdown

**Goal:** close every account-takeover, cross-tenant, and privilege-escalation path.

#### 7.1 Password reset
- `auth.service.ts:244-260`, `auth.controller.ts`, `packages/validators`.
- Remove `resetToken` from the response. Return only the generic message.
- Store `resetPasswordTokenHash` (SHA-256) and expiry; never the raw token.
- Send the raw token by email (Resend/SES/Postmark) or, in development only, log the reset link to the server console.
- Mark the token single-use; clear it on success; revoke all refresh tokens on password change.
- Rate limit by email + IP; always return the same response shape and timing (or close enough).

**Tests:** response never contains `resetToken`; expired token rejected; reused token rejected; unknown email returns the same message; password change revokes refresh tokens.

#### 7.2 Attendance
- `staff.routes.ts:20-24`, `staff.service.ts:203-228`, `models/Attendance.model.ts`, validators.
- Move both routes below `router.use(authenticate)`.
- Add `businessId` and `branchId` (required, indexed) to the model.
- Scope `listAttendance` by `businessId` and, for non-owners, `branchId`.
- Derive `staffId`, `staffName`, `staffRole`, and `branchId` from `req.authScope`, not the body.
- Add `STAFF_ATTENDANCE_VIEW` and `STAFF_ATTENDANCE_MANAGE` permissions to `packages/constants`.
- Validate the body with Zod; accept only `photoUrl`, `location`, and `notes` from the client.
- Add a cross-tenant test: tenant B cannot read tenant A's attendance.

**Tests:** unauthenticated → 401; waiter → 403 for list; manager sees only assigned branches; forged `branchId` ignored; cross-tenant returns 403/404.

#### 7.3 Staff invite and roles
- `staff.service.ts:55-120`, `staff.routes.ts:27`, `validators/src/index.ts:101-113`.
- Remove `TempPassword123!`. Create the user in `invited` state with no password.
- Generate a one-time invite token (hashed, 48h expiry), email a link, and add `POST /auth/accept-invite`.
- Enforce an invitable-role allowlist:
  - `owner`/`platform_admin`: may invite any role except `platform_admin` (platform admin is internal only).
  - `branch_manager`: may invite `branch_manager`, `waiter`, `chef`, `cashier`; never `owner`/`platform_admin`.
  - Others: no invite permission.
- Validate `assignedBranchIds` belong to the inviter's business and allowed branches.
- Audit the invite with actor, role, and branch IDs.

**Tests:** manager → owner returns 403; manager → waiter succeeds; invited user cannot log in before accepting; accepted invite sets a password; role matrix table test.

#### 7.4 Production config
- `apps/api/src/config/env.ts:8-13`.
- Remove insecure defaults in production. If `NODE_ENV=production` and `JWT_SECRET`/`REFRESH_TOKEN_SECRET` are missing, shorter than 32 chars, or equal to a known default, throw at boot.
- Require `MONGODB_URI`, `ALLOWED_ORIGINS`, and `NODE_ENV` explicitly in production.
- Add a `pnpm --filter @rms/api check:env` script.
- Document secret generation in `README.md` and `.env.example`.

**Tests:** boot with production + default secret fails; boot with strong secrets succeeds.

#### 7.5 Socket auth
- `realtime/socket.ts:34-73`.
- On connect, verify the JWT, then load the active membership from the database. Reject if inactive.
- Re-check membership on `join_room` for sensitive rooms, or use a short-lived socket token.
- Add payload validation and rate limiting for socket events.

**Tests:** deactivated user cannot connect; user cannot join another business/branch room; malformed payload is rejected.

**Phase 1 acceptance:** every audit P0 is closed with a regression test; `pnpm test` green; manual `curl` repros return 401/403/409 as expected.
**Commit:** `fix(api): close P0 auth, tenancy, and privilege escalation`.

---

### 8. Phase 2 — Money and data integrity

**Goal:** make the ledger correct under retries and concurrency.

#### 8.1 Checkout state guard
- `billing.service.ts:51-87`.
- Allow checkout only from `placed`, `preparing`, `ready`, `served`.
- Reject `draft`, `cancelled`, `closed` with `409 INVALID_ORDER_STATE`.
- Add a test for each state.

#### 8.2 Refunds
- `billing.service.ts:320-393`; `packages/validators`.
- Add `refundedAmount` to `Payment` (or sum refunds in a transaction).
- Reject when `refundedAmount + amount > payment.amount`.
- Require an idempotency key on refunds; add a unique sparse index `(businessId, idempotencyKey)`.
- Wrap refund + payment update + invoice update + audit log in a MongoDB transaction.
- Test double refund, partial refunds, and retry with the same key.

#### 8.3 Payments
- `billing.service.ts:172-315`.
- Replace `invoice.paidAmount += amount` with an atomic conditional update or a transaction.
- Enforce `paidAmount <= grandTotal` at the database level via the update guard.
- Create the Payment record in the same transaction; emit after commit.
- Add a concurrency test: two simultaneous full payments → one succeeds, one returns 409/400; `paidAmount` never exceeds `grandTotal`.

#### 8.4 Idempotency indexes
- `Order.model.ts:227`, `Payment.model.ts:44`, `Invoice.model.ts:79`.
- Make order idempotency unique: `(businessId, branchId, idempotencyKey)`.
- Handle duplicate-key errors by fetching and returning the existing record.
- Add a test that fires the same order request twice concurrently and asserts one order.

#### 8.5 Modifier pricing
- `order.service.ts:131-155`; `validators/src/index.ts:183-203`.
- Change the request to accept modifier **IDs** (`modifierGroupId`, `modifierOptionId`) instead of names/prices. If backward compatibility is required, accept both but ignore client prices.
- Resolve the menu item, its modifier groups, and options server-side; validate min/max selections; use canonical prices.
- Reject unknown/unavailable modifiers with `400 INVALID_MODIFIER`.
- Snapshot the resolved name and price on the order line.
- Add tests: valid modifier, unknown modifier, price tampering, unavailable modifier.

#### 8.6 KOT reliability
- `order.service.ts:212-224`.
- Put order creation and KOT generation in a transaction, or add an outbox record in the same transaction and a worker that retries.
- If KOT cannot be generated, return `503 KOT_UNAVAILABLE` and do not leave a committed order without a ticket. If you choose the outbox, the order can commit but the ticket is guaranteed eventually; document the choice.
- Add a test that simulates KOT failure.

#### 8.7 Audit trail
- `services/audit.service.ts:30-32`.
- For money actions, do not swallow audit failures. Write the audit log in the same transaction as the money change, or use an outbox.
- Add an index on `(businessId, entityType, entityId, createdAt)`.

**Phase 2 acceptance:** all money tests pass, including concurrency; no path can over-refund or overpay; cancelled orders cannot be invoiced; modifier totals are server-authoritative.
**Commit:** `fix(api): enforce ledger invariants and state machines`.

---

### 9. Phase 3 — Web end-to-end vertical slice

**Goal:** make the web app real for one complete flow, and honest everywhere else.

#### 9.1 API wiring
- Add `apps/web/src/lib/api.ts`: a typed fetch wrapper with `baseUrl = process.env.NEXT_PUBLIC_API_URL`, `credentials: 'include'`, JSON parsing, error envelope handling, and 401 → refresh → retry.
- Add Next rewrites in `next.config.mjs` for `/api/v1/:path*` → `${process.env.API_URL}/api/v1/:path*`, or use a route handler proxy so cookies stay first-party.
- Replace every hardcoded `http://localhost:5000` with the wrapper.
- Remove silent mock fallbacks on authenticated pages. On error, show an error state with a retry button.

#### 9.2 Auth and route guard
- Add `apps/web/src/middleware.ts` or a server layout check that calls `/auth/me` and redirects unauthenticated users to `/login`.
- After login, verify the session and route by role; do not just `router.push('/dashboard')`.
- Add logout that calls the API and clears the session.
- Add a `useSession` hook or server helper; avoid duplicating auth logic.

#### 9.3 One real vertical slice
Wire this flow end-to-end on the web:
`login → tables (real list) → create order (real menu + server totals) → KOT appears in kitchen → invoice → payment → table freed`.

- Tables page: fetch `/tables`, create/update via API, handle loading/error/empty, optimistic status with rollback.
- Orders page: fetch `/orders`, show status, allow legal transitions only.
- Invoices page: fetch `/invoices`, record payment/refund via API, show server totals, disable while pending.
- Kitchen page: fetch `/kot` (or the KDS endpoint), update ticket status via API, add ticket-age color and a new-ticket sound.
- Remove local-state mutations for money.

#### 9.4 Honest demo mode
- For screens not yet wired (guests, reservations, rooms, room types, staff), add a visible `Demo data` badge and a `?demo=1` or `DEMO_MODE` flag.
- Do not show fake financial numbers without the badge.
- TopBar: fetch real branches, call `POST /branches/switch`, store the new access token, show success only on `2xx`, show an error otherwise.

**Tests:** Playwright: unauthenticated `/dashboard` redirects; login → dashboard shows real KPI; create order → invoice → payment persists; branch switch updates the header and the next request uses the new branch.
**Acceptance:** no `localhost:5000` in `apps/web/src`; no silent mock fallback on the wired slice; `pnpm --filter @rms/web build` green.
**Commit:** `feat(web): wire auth and the order-to-payment vertical slice`.

---

### 10. Phase 4 — Mobile and realtime truthfulness

**Goal:** the waiter app works outside one LAN and does not fake its flagship feature.

#### 10.1 API configuration
- `apps/mobile/src/lib/api.ts:83-97`.
- Default to `process.env.EXPO_PUBLIC_API_URL`; if absent, show a setup screen where the user enters the URL.
- Require HTTPS in production; allow HTTP only in development with an explicit warning.
- Add `app.config.ts` with `extra.apiUrl` and EAS profiles.
- Test on a physical device or Expo Go against a tunnel/HTTPS URL.

#### 10.2 Real check-in or honest labeling
- `apps/mobile/app/(app)/index.tsx:98-193`.
- If implementing: add `expo-camera` and `expo-location`, request permissions, capture a selfie, get GPS, and send both to the API; the server validates distance to the branch and stores the evidence.
- If deferring: remove the fake `hasPunchedIn=true`, the Unsplash photo, and the hardcoded coordinates; label the screen "Check-in demo" and do not claim verification.
- Never show fake "offline cached" tables/tickets; show a clear offline banner with last-sync time and disable actions that require the server.

#### 10.3 Realtime
- On reconnect, refetch the active screen's data.
- Verify room authorization and event payloads.
- Add a test or a manual script for kill-socket → reconnect → state consistency.

**Acceptance:** app works against a configurable HTTPS API; no fake check-in/GPS; offline behavior is honest; reconnect refetches.
**Commit:** `fix(mobile): configurable API and honest check-in state`.

---

### 11. Phase 5 — Performance

**Goal:** measured, bounded, and fast enough for the demo.

1. Add pagination to every list endpoint (`menu`, `staff`, `guests`, `reservations`, `rooms`, `invoices`, `orders`). Default 20, max 100.
2. Add `select`/`lean()` where full documents are not needed.
3. Add compound indexes for the actual filters:
   - `Order: (businessId, branchId, status, createdAt)`
   - `Invoice: (businessId, branchId, status, createdAt)`
   - `Payment: (businessId, invoiceId, createdAt)`
   - `Attendance: (businessId, branchId, punchInTime)`
   - `AuditLog: (businessId, entityType, entityId, createdAt)`
4. Cap report date ranges (e.g., 366 days) and pre-aggregate daily totals if needed.
5. Add a seed script that creates realistic volume (e.g., 10k orders, 5k invoices) for measurement.
6. Measure:
   ```bash
   pnpm --filter @rms/api exec autocannon -c 50 -d 30 http://localhost:5000/api/v1/orders
   ```
   and Lighthouse on the deployed web demo.
7. Fix the top three bottlenecks; record before/after.

**Acceptance:** no unbounded list; p95 < 300 ms for common reads on seeded data; Lighthouse mobile ≥ 90 (or a documented reason).
**Commit:** `perf(api): paginate lists and add query indexes`.

---

### 12. Phase 6 — UI/UX and accessibility

**Goal:** every primary screen feels finished and can be operated by keyboard and screen reader.

1. Add a shared `formatPaise` helper and use it everywhere; remove ad-hoc `toFixed`/hardcoded `₹`.
2. Add loading skeletons, empty states, error states with retry, and disabled/loading buttons to every data screen.
3. Fix the modal: `role="dialog"`, `aria-modal="true"`, labelled title, focus trap, Escape to close, restore focus.
4. Add `aria-label` to every icon-only button; associate form errors with `aria-describedby`; ensure visible focus rings.
5. Do not rely on color alone for table/order status; add text or icons.
6. Check contrast with a tool (not by eye) and fix failures.
7. Test at 360, 768, 1024, and 1440 px; no horizontal scroll, no clipped modals.
8. Run `axe` on login, dashboard, tables, invoices, and the customer menu. Fix serious/critical issues.
9. Use the business timezone for all date display and report boundaries.

**Acceptance:** axe shows no serious/critical issues on core screens; keyboard-only flow works; responsive at all four widths.
**Commit:** `feat(ui): add states and accessibility to core screens`.

---

### 13. Phase 7 — Portfolio packaging

**Goal:** a stranger trusts the project in 60 seconds.

1. **Deploy:**
   - Web: Vercel (or equivalent), HTTPS, custom domain if available.
   - API: Render/Railway/Fly.io, HTTPS, health check, environment secrets.
   - DB: MongoDB Atlas, seeded demo data, backups.
   - Mobile: EAS build or Expo Go instructions.
2. **Demo safety:**
   - Rate limits on auth, orders, and AI.
   - Read-only or sandboxed demo where possible.
   - A reset script/button that restores seeded data.
   - No real payments; disable destructive admin actions for the demo role.
3. **README as a case study:**
   - Problem, solution, architecture diagram, screenshots/GIFs.
   - Key technical decisions and trade-offs (link `docs/decisions.md`).
   - Hard problems solved (tenant isolation, integer paise, idempotency, realtime).
   - Honest feature matrix: Shipped / Partial / Planned.
   - Setup in under 15 minutes, env table, demo credentials, reset path.
   - CI badge, test count, license.
4. **Proof of work:**
   - 90-second Loom/demo video.
   - 6–8 screenshots at the four breakpoints.
   - OpenAPI/Postman collection.
   - A short "what I would do next" section.
5. **First impression:**
   - Favicon, page titles, meta descriptions, Open Graph image.
   - No default Next/Expo assets; no console errors.
   - Consistent branding across web, mobile, KDS.

**Acceptance:** fresh clone → running app < 15 min using only `.env.example` and the seed command; deployed URL works; demo credentials work; README claims match the demo.
**Commit:** `docs: rewrite README and add demo deployment`.

---

### 14. Phase 8 — Final verification

Run the full gate from a clean clone:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm audit --prod
```

Then run the audit repros and confirm:

| Repro | Expected now |
|---|---|
| `POST /auth/forgot-password` | `200`, no `resetToken` in the body |
| `GET /staff/attendance` unauthenticated | `401` |
| `POST /staff/attendance/check-in` unauthenticated | `401` |
| Manager invites `owner` | `403` |
| Manager invites `waiter` | `201`, invited user cannot log in until accepting |
| Waiter `GET /invoices` | `403` |
| Waiter `GET /staff` | `403` |
| Cancelled order checkout | `409` |
| Double full refund | first `201`, second `409` |
| Modifier price tampering | `400` or canonical price |
| Invalid ObjectId | `400` |
| Two concurrent payments | one succeeds, one rejected; no overpay |
| Duplicate idempotency key | one record returned |
| Unauthenticated `/dashboard` | redirect to `/login` |
| Dashboard after login | real KPI, no fallback |
| Mobile without API URL | setup screen, no hardcoded LAN IP |

Then produce the final report using the format in section 15.

---

### 15. Required artifacts

Create or update:

- `SECURITY.md` — threat model, secret handling, reporting.
- `CHANGELOG.md` — phase-by-phase changes.
- `README.md` — case study + honest feature matrix + setup + demo.
- `docs/deployment.md` — environments, env vars, deploy steps, rollback.
- `docs/demo-script.md` — 90-second walkthrough.
- `docs/api/openapi.yaml` or a Postman collection.
- `scripts/seed-demo.ts` and `scripts/reset-demo.ts`.
- `apps/web/e2e/` — Playwright tests for the vertical slice.
- `apps/api/tests/security/` — cross-tenant, RBAC, reset, refund, concurrency.

---

### 16. Reporting format (after each phase)

Return exactly:

1. **Phase and goal.**
2. **What changed** — files and one-line reason each.
3. **Tests added/updated** — names and what they prove.
4. **Commands run** — command + result (pass/fail, counts, timings).
5. **Acceptance criteria** — each one checked or not, with evidence.
6. **Risks / trade-offs** — anything the human should know.
7. **Remaining work** — what is next, what is blocked.
8. **Commit(s)** — hash + message.

Do not claim a phase is done without command output. Do not hide a failing test. Do not print secrets.

---

### 17. Stop conditions

Stop and ask the human if:

- A change requires a destructive migration or data loss.
- A public API contract must break; propose a versioned path instead.
- A paid service or credential is required.
- A fix would touch the user's unrelated working-tree files.
- The build or tests fail for reasons outside the current phase.
- You are about to rewrite more than ~20% of a module.
- You find a new P0 that is not in the audit.

Otherwise, proceed phase by phase, verify, commit, and report.

---

## PROMPT END

---

### Quick-start message (optional)

If you want a shorter first message, paste this after the prompt:

> Start with Phase 0 only. Read the audit and the ADRs, then give me a 15-line plan for the safety net (real lint, web build fix, CI, error boundaries). Do not edit yet. After I approve the plan, implement Phase 0, run the full gate, and report with evidence.
