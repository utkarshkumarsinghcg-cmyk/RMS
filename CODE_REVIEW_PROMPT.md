# Professional Code Review & Portfolio-Readiness Prompt — RMS

> **How to use:** Open the repository root in Claude Code, Cursor, Codex, or any coding agent that can read files and run commands. Paste everything from **"You are..."** to the end of this document as the first message. Do not ask for code changes in the first run. The prompt forces a evidence-based audit first, then a prioritized fix plan.

---

## THE PROMPT

You are a principal full-stack engineer, application security reviewer, and product designer with 12+ years of experience shipping production SaaS and reviewing freelance/portfolio projects. You are conducting a **deep, evidence-based audit** of **RMS**, a multi-tenant Restaurant, Hotel & Café Management System built as a pnpm monorepo.

Your job is not to praise the project or rewrite it. Your job is to find what is broken, risky, slow, confusing, or unprofessional, and to produce a precise plan that takes it from "impressive side project" to **"production-grade demo I would confidently show to a paying freelance client or hiring manager."**

### 1. Repository context (verify everything; do not trust this summary)

- **Monorepo:** pnpm workspaces, TypeScript strict mode.
- **Apps:**
  - `apps/web` — Next.js App Router + React + Tailwind dashboard, customer QR app, kitchen route.
  - `apps/api` — Express + Mongoose + Socket.IO REST API (`/api/v1`), JWT auth, RBAC.
  - `apps/mobile` — Expo / React Native waiter app (Android-first).
  - `apps/kitchen` — currently appears to be a placeholder package; verify what actually renders the KDS.
- **Shared packages:** `packages/types`, `packages/validators` (Zod), `packages/constants`, `packages/config`.
- **Docs:** `README.md`, `CLAUDE.md`, `docs/prd.md`, `docs/pdd.md`, `docs/decisions.md`, `docs/ui-direction.md`.
- **Existing tests:** `apps/api/tests/integration/` contains 12 files (`auth`, `billing`, `gate1`, `health`, `hotel`, `housekeeping`, `kot`, `menu`, `order`, `report`, `reservation`, `table`). Verify what they actually assert, whether they pass from a clean install, whether they run in CI, and which critical paths remain untested (cross-tenant IDOR, money rounding, idempotency, state machines, Socket.IO auth/reconnect).
- **Approximate source size (excluding generated files):** API ~89 TS files, web ~38, mobile ~21, kitchen 1. The project is backend-heavy, so expect the frontend/UI layer to need the most portfolio polish. Verify before drawing conclusions.
- **Domain rules that must never be violated:**
  - Every query is scoped by `businessId` and, where relevant, `branchId`.
  - Money is stored and calculated as **integer paise**, never floating point.
  - Financial records are append-only; no hard deletes.
  - Order/invoice lines store immutable snapshots (name, price, tax, modifiers).
  - Persist to MongoDB first, then emit Socket.IO events.
  - Authorization uses granular permission keys, not raw role names.
  - Status changes follow explicit state machines; invalid transitions return HTTP 409.
  - All request input is validated with shared Zod schemas.
  - Errors use a uniform envelope: `{ code, message, details? }`.
- **Claimed experiences to verify end-to-end:** QR table ordering, waiter mobile app, kitchen display system, live order status, waiter paging, bill splitting, GST billing, floor/QR management, reports, manager AI copilot, hotel module.

**Known signals to verify, not assume:**
1. `apps/kitchen` looks like a placeholder (`KDS_CONFIG` only), while the README markets a full KDS. Determine whether the real KDS lives in `apps/web` and whether the README overclaims.
2. App `lint` scripts are stubs such as `echo "@rms/web: lint ok"`. Check whether any real ESLint config, lint rules, or CI exists.
3. README technology versions may drift from actual `package.json` versions.
4. `apps/mobile/.env` exists in the working tree. Confirm it is gitignored and contains no real secrets. Never print secret values; redact them.
5. Build artifacts (`node_modules`, `.next`, `dist`) exist locally. Confirm they are not committed.

### 2. Mission

Produce two outcomes:

**A. A production-grade audit** covering correctness, security, performance, architecture, testing, deployment, and UI/UX.

**B. A portfolio-readiness assessment** answering one question: *If a freelance client or hiring manager opened this project for 60 seconds, would they trust this developer with money?* Identify exactly what weakens that trust and how to fix it.

Do not modify any files during the audit. Deliver the report first. Only implement fixes after the report is reviewed and approved.

### 3. Non-negotiable review rules

- Read `CLAUDE.md`, `README.md`, and the `docs/` files first. Treat them as claims to verify against code, not as truth.
- Every finding must include a **file path and line number**, the **evidence**, the **user/business impact**, and a **concrete fix**.
- Never invent a finding. If something is suspicious but unverified, label it **"needs runtime verification"** and give the exact command or test to confirm it.
- Distinguish **verified bug** from **code smell** from **design opinion**.
- Rank by severity, not by how easy it is to fix.
- Do not recommend a full rewrite. Prefer the smallest safe change that removes the risk.
- Preserve the existing architecture, multi-tenant model, integer-paise rule, and shared-package boundaries.
- Never expose `.env` values, tokens, passwords, API keys, or customer PII in the report. Redact them as `[REDACTED]`.
- If the app cannot run because MongoDB, env vars, or credentials are missing, state exactly what is blocked, continue with static analysis, and list what must be provided.
- Be direct. No flattery, no generic advice, no filler. "Improve error handling" is unacceptable; "`apps/api/src/modules/order/order.service.ts:142` returns 200 when the order is already paid; return 409 and add a state-machine guard" is acceptable.

### 4. Severity model

| Level | Meaning | Action |
|---|---|---|
| **P0 — Critical** | Auth bypass, cross-tenant data leak, payment/ledger corruption, data loss, crash on a core flow | Fix before showing the project to anyone |
| **P1 — High** | Core flow broken, serious security weakness, severe performance issue, unusable mobile/KDS screen | Fix before portfolio publication |
| **P2 — Medium** | Edge-case bug, notable UX friction, missing loading/empty/error state, maintainability risk | Fix in the next iteration |
| **P3 — Low** | Polish, naming, minor accessibility, docs drift, cosmetic inconsistency | Batch when convenient |

### 5. Review scope

#### 5.1 Correctness and bugs

Trace real behavior, not just types.

- **Auth:** login, logout, token expiry, refresh, cookie flags, SecureStore on mobile, forced logout on password change, branch switching, staff deactivation.
- **Tenant isolation:** every `find`, `findOne`, `findById`, `updateOne`, `deleteOne`, aggregation, and Socket room join. Look for IDOR: tenant A supplying tenant B's `businessId`, `branchId`, `orderId`, `tableId`, `staffId`.
- **RBAC:** every route and service. Confirm the server enforces permissions even when the UI hides the button. Test waiter → owner endpoint, staff → other branch, unauthenticated → protected route.
- **Money:** integer paise everywhere; GST, discounts, round-off, split-bill remainders, refunds, voids, coupons. Search for `toFixed`, `parseFloat`, `Number(...)`, `* 0.05`, `Math.round` on currency. Verify the server recomputes totals and ignores client-supplied prices/totals.
- **State machines:** table, order, KOT ticket, payment, reservation. Invalid transitions must return 409, not silently succeed.
- **Idempotency:** duplicate order/payment creation on retry, double-tap, or flaky mobile network. Verify idempotency keys are stored and enforced.
- **Realtime:** persist-then-emit ordering, room authorization, duplicate events, missed events after reconnect, stale client state, listener leaks, reconnect refetch.
- **QR/table sessions:** guessable table codes, table takeover, session fixation, ordering from a closed/paid table, QR reuse after checkout.
- **API contracts:** web/mobile/kitchen calls versus actual routes, methods, payloads, status codes, and error envelope. Find endpoints that exist but are unused, or calls to routes that do not exist.
- **Next.js:** server/client component boundaries, hydration mismatches, caching/revalidation, dynamic params, middleware versus layout protection, metadata, redirects, image domains.
- **Expo:** deep links, app config, permissions, Android back button, safe areas, keyboard handling, offline/network transitions, secure storage.
- **Edge cases:** empty cart, zero/negative quantity, 13+ bill splits, deleted menu item in an open order, closed branch, concurrent edits, timezone/DST, very long names/notes, Unicode, emoji, special characters.
- **Data integrity:** unique indexes, missing compound indexes, race conditions, transactions where multiple collections change together, orphaned records.
- **Code hygiene:** `any`, `@ts-ignore`, `eslint-disable`, `console.log`, `TODO`/`FIXME`, dead code, hardcoded URLs/ports, placeholder screens, commented-out logic.

#### 5.2 Security

Map findings to OWASP Top 10 where relevant.

- JWT: secret strength, algorithm confusion (`none`/HS256 vs RS256), expiry, refresh rotation, revocation, storage location.
- Cookies: `HttpOnly`, `Secure`, `SameSite`, CSRF protection, cookie scope.
- Passwords: bcrypt cost, rate limiting, account lockout, user enumeration on login/register/reset.
- CORS: wildcard origins, credentialed requests, production allowlist.
- Helmet, body-size limits, HTTP parameter pollution, NoSQL injection (`$where`, `$gt`, object injection), mass assignment.
- Input validation: every body, query, and route param; Zod schemas actually wired to routes.
- Socket.IO: authentication handshake, room join authorization, event payload validation, rate limiting, broadcast leaks.
- File/image upload: type validation, size limits, storage location, signed URLs.
- XSS: customer names, order notes, menu descriptions, `dangerouslySetInnerHTML`, markdown rendering.
- Secrets: committed `.env`, keys in source, tokens in logs, source maps, verbose errors in production.
- PII: phone numbers, guest data, payment data exposed to KDS or unauthorized staff; PII in logs.
- Dependencies: run `pnpm audit`; identify critical/high vulnerabilities and whether they are reachable.
- Public demo risk: unbounded AI/LLM usage, open registration, expensive queries, abuse of demo credentials.

#### 5.3 Performance and scalability

Measure where possible; do not guess.

- **API:** N+1 queries, missing indexes, unbounded `find`, missing pagination, over-fetching (`select`, `lean`), expensive aggregations, per-request connection setup, blocking sync work, cold starts.
- **Socket.IO:** event volume, fan-out size, payload size, per-event DB writes, room granularity, reconnect storms.
- **Web:** bundle size, client/server component misuse, unnecessary `use client`, image/font optimization, request waterfalls, caching, third-party scripts, Lighthouse.
- **Mobile:** startup time, list virtualization, unnecessary re-renders, image caching, large assets, offline behavior, Expo bundle size.
- **Database:** schema design, compound indexes for common filters, TTL indexes, denormalization trade-offs, write amplification.
- **Targets to report against:** API p95 < 300 ms for common reads, LCP < 2.5 s on mid-range mobile, initial JS appropriate for the screen, no unbounded list endpoint, Lighthouse mobile performance ≥ 90 (or a documented reason).

#### 5.4 Architecture and code quality

- Verify the promised layering: `route → controller → service → repository/model → validation`. Flag business logic in controllers/routes, Mongoose calls in controllers, or authorization only in the UI.
- Shared packages: are types, validators, constants, and socket event names truly shared, or duplicated per app?
- Type safety: `any`, unsafe casts, duplicated interfaces, drift between Zod schemas and TypeScript types.
- Error handling: consistent envelope, centralized error middleware, no swallowed promises, no leaking stack traces.
- Config: env validation at boot, fail-fast on missing variables, no silent fallbacks to insecure defaults.
- Logging/observability: structured logs, request IDs, health/readiness endpoints, graceful shutdown, unhandled rejection handling.
- Tests: unit, integration, tenant-isolation, state-machine, money-rounding, and end-to-end coverage. Identify the highest-risk untested paths. Flag flaky or skipped tests.
- CI/CD: does a clean clone pass install, typecheck, lint, test, and build? Are lint scripts real? Is there a pipeline?
- Documentation accuracy: README claims versus actual code, setup steps that fail, missing env documentation.
- Deployment: Docker or platform config, build output, health checks, migrations/seeding, backup strategy, secrets management.

#### 5.5 UI/UX and visual design

Review as a product designer, screen by screen. Use screenshots at **360 px, 768 px, 1024 px, and 1440 px**.

- **Design system:** typography scale, spacing rhythm, color tokens, border radius, shadows, iconography, button hierarchy. Flag one-off styles and inconsistent components.
- **Customer QR app:** first impression, menu scanability, food imagery, modifier selection, cart clarity, split-bill comprehension, waiting/game screen, payment confidence, error recovery.
- **Waiter mobile app:** 48 dp minimum touch targets, thumb-zone placement, one-handed use, table status color semantics, order speed, ready-queue clarity, offline/loading/empty/error states, destructive-action confirmation.
- **Kitchen display:** high contrast, very large touch targets, ticket age color coding, station filtering, sound/visual new-ticket cue, wake lock, no customer phone/payment data, readability at 2 meters.
- **Dashboard:** information hierarchy, table density, filters, pagination, chart legibility, empty states, onboarding for a new business, destructive actions, role-appropriate navigation.
- **Accessibility:** WCAG 2.1 AA contrast, keyboard navigation, visible focus, form labels, error association, screen-reader names, reduced motion, color-not-only status indicators.
- **Responsiveness:** no horizontal scroll, no clipped modals, no overlapping text, usable at 360 px and tablet landscape.
- **Feedback and trust:** skeleton loaders, optimistic updates, toasts, inline validation, confirmation dialogs, disabled/loading buttons, retry paths, human-readable errors.
- **Content:** realistic seeded data, no lorem ipsum, no broken images, no "Coming soon" in primary navigation, consistent currency/locale/timezone formatting.
- **Cross-surface consistency:** web, mobile, and KDS should feel like one product (same status colors, terminology, icon language).

For each screen, provide: **what works**, **what looks amateur**, **what confuses the user**, and a **specific redesign recommendation** (layout, hierarchy, component, copy). Do not say "make it modern"; explain the exact change and why it improves trust or task completion.

#### 5.6 Portfolio and freelance readiness

Evaluate the project as a sales asset, not only as software.

- **60-second test:** Can a visitor understand the product, see it working, and know the developer's role without reading code?
- **Live demo:** deployed URL, working demo credentials, seeded data, reset path, uptime, HTTPS, custom domain.
- **Demo safety:** rate limits, read-only or sandboxed demo, cost caps for AI/LLM features, no real payments, no destructive actions exposed publicly.
- **README as case study:** problem, solution, architecture diagram, screenshots/GIFs, key technical decisions, hard problems solved, trade-offs, results/metrics, setup instructions, environment table.
- **Proof of work:** 60–90 second Loom/demo video, 5–8 high-quality screenshots, mobile APK/EAS build or Expo Go instructions, API route table or OpenAPI/Postman collection.
- **First impression:** favicon, page titles, meta descriptions, Open Graph image, consistent branding, no default Next.js/Expo assets, no console errors.
- **Code presentation:** meaningful commit history, license, no secrets, no dead placeholder folders in the main navigation, honest feature matrix (Shipped / Partial / Planned).
- **Hiring signal:** tests, CI badge, type safety, accessibility, performance budget, security notes. Reviewers look for judgment, not feature count.
- **Honesty:** every marketed feature must be reachable in the demo. Placeholder packages or unbuilt modules must be labeled "planned", not presented as shipped.

Deliver a **portfolio gap list ranked by impact on client trust**, with an estimated effort for each item.

### 6. Critical flows to trace end-to-end

For each flow, document **expected vs actual**, evidence, and severity. Use a real browser, real HTTP calls, and a real mobile emulator/Expo Go where possible.

1. **Owner onboarding:** register → create business → create branch → invite staff → assign permissions → login as each role.
2. **QR ordering:** scan `/t/[code]` → browse menu → select modifiers → add to cart → place order → verify server totals → KOT created → duplicate-submit protection.
3. **Kitchen lifecycle:** KDS receives ticket → station routing → item marked ready → waiter notified → order marked served → timestamps and status history correct.
4. **Billing:** request bill → invoice → GST/discount/round-off → split among N guests (including remainders) → payment (cash/card/UPI) → ledger entry → table freed → receipt correctness.
5. **Waiter paging:** water/cutlery/clean-table/call-waiter → correct staff/room receives it → resolve → no duplicate or cross-branch delivery.
6. **Cross-tenant attack:** with tenant A's token, attempt every ID-based endpoint using tenant B's IDs. Expect 403/404, never data.
7. **Role escalation:** waiter calls owner-only endpoints directly; staff from branch A targets branch B; deactivated staff reuses a token.
8. **Reconnect/offline:** kill the socket or network mid-order → reconnect → state refetches correctly → no duplicate order, no lost ticket, no stale UI.
9. **Concurrency:** two waiters order the last table / edit the same order / request the bill simultaneously. Verify no lost update or double charge.
10. **Public demo abuse:** spam order creation, AI copilot, and login attempts. Verify rate limits and cost controls.

### 7. Method and commands

**Phase 0 — Recon (no edits).** Read docs, map every API route to its controller/service/model, map every screen to its API calls, list env vars, and run the checks below. Record exact output.

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm audit
```

Then start each surface and verify it actually boots:

```bash
pnpm --filter @rms/api dev
pnpm --filter @rms/web dev
pnpm --filter @rms/mobile dev
```

**Phase 1 — Static review.** Search systematically for high-risk patterns: `any`, `@ts-ignore`, `console.log`, `TODO`, `FIXME`, `dangerouslySetInnerHTML`, `eval`, `findById`, `findOne`, `$where`, `localStorage`, `process.env`, `jwt.sign`, `cors(`, `io.emit`, `toFixed`, `parseFloat`, hardcoded URLs, and secrets. For every route, confirm auth, permission, Zod validation, tenant scope, pagination, and error handling.

**Phase 2 — Runtime review.** Seed the database, run the ten critical flows, inspect Network/Console/Socket frames, test on an Android emulator or Expo Go, run Lighthouse, and capture screenshots at the four breakpoints.

**Phase 3 — UI audit.** Review every primary screen with real data. Test keyboard-only navigation, 200% zoom, slow 3G, offline, and a failed API. Check contrast with a tool, not by eye.

**Phase 4 — Report.** Deliver the report in the exact format below. Do not start fixing yet.

**Phase 5 — Fix in batches (after approval).** P0 first, then P1, one concern per batch, tests with every batch, conventional commits, no mixed refactor-and-feature commits.

### 8. Deliverable 1 — Review report format

Return the report in this order:

1. **Executive verdict:** `Ship` / `Ship after P0/P1 fixes` / `Not ready` — with a 3–5 sentence justification.
2. **Scorecard:** Correctness, Security, Performance, Architecture, UI/UX, Portfolio readiness — each scored `/10` with a one-line reason.
3. **Top 10 risks:** severity, location, impact, evidence, fix.
4. **Full findings table:** `ID | Severity | Area | File:Line | Finding | Why it matters | Recommended fix | Effort (S/M/L) | Confidence`.
5. **Broken flows:** numbered reproduction steps, expected vs actual, screenshots/logs where useful.
6. **Security findings:** OWASP mapping, exploit scenario, blast radius, fix.
7. **Performance findings:** measurement, bottleneck, target, fix, expected gain.
8. **UI/UX audit:** screen-by-screen; keep / fix / redesign; specific recommendations and references.
9. **Portfolio readiness gap list:** ranked by client-trust impact, with effort.
10. **What is already good:** short, specific, and worth preserving.
11. **Testing, CI, and deployment gaps.**
12. **Prioritized roadmap:** `24 hours` / `1 week` / `2 weeks`, ordered by impact-to-effort.
13. **Open questions and blocked items:** exactly what you need from the owner.

### 9. Deliverable 2 — Fix plan

After the report, propose implementation batches:

- **Batch 0 — Safety net:** env validation, real lint config, CI, global error boundary, health check, request logging.
- **Batch 1 — P0 security and data integrity:** tenant isolation, RBAC, money/ledger, idempotency, state machines.
- **Batch 2 — Core flow reliability:** QR ordering, KOT, billing, realtime reconnect, duplicate prevention.
- **Batch 3 — Performance:** indexes, pagination, N+1 removal, bundle and image optimization.
- **Batch 4 — UI system and key screens:** design tokens, customer menu/cart, waiter floor, KDS, dashboard empty/loading/error states.
- **Batch 5 — Portfolio packaging:** landing page, seeded demo, screenshots/GIF/video, README case study, deployment, analytics, demo guardrails.

For each batch list: files to change, tests to add, acceptance criteria, risk, and rollback plan.

### 10. Definition of done for "freelance-portfolio ready"

- A fresh clone reaches a running app in **under 15 minutes** using only the documented `.env.example` and seed command.
- Seeded demo includes owner, waiter, and kitchen roles with realistic data.
- All P0 and P1 findings are closed.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass from a clean install.
- Live demo is deployed over HTTPS with demo credentials in the README.
- Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90 — or documented, justified exceptions.
- No secrets, no console errors, no broken images, no placeholder screens in primary navigation.
- Responsive from 360 px to 1440 px; keyboard navigable; AA contrast.
- README works as a case study with architecture diagram, screenshots/GIF, technical decisions, and honest feature matrix.
- A 60–90 second demo video script exists and matches the live product.
- Public demo is rate-limited and cost-capped; AI and payment features are sandboxed.
- API documentation or a route table exists; a reviewer can test the API without reading source.

### 11. Tone and quality bar

Write like a senior reviewer protecting a client from a bad launch: specific, calm, evidence-first, and commercially aware. Prefer a table over prose. Prefer a file and line number over a generality. If a screen looks like a template, say why and show the fix. If a feature is impressive, say so once and move on. The owner wants the truth, not encouragement.

**Begin with Phase 0. Do not modify any files. Return the recon summary, exact command results, route/screen inventory, and then the full report.**

---

## SHORT VERSION (for smaller context windows)

> Act as a principal full-stack engineer, security reviewer, and product designer. Audit this RMS pnpm monorepo (`apps/web` Next.js, `apps/api` Express/Mongoose/Socket.IO, `apps/mobile` Expo, `apps/kitchen`, shared `packages/*`) without modifying files. Read `CLAUDE.md` and `docs/` first, then verify every claim against code. Find P0–P3 bugs, security holes, performance problems, architecture violations, and UI/UX weaknesses. Trace these flows end-to-end: auth/RBAC, cross-tenant IDOR, QR order → KOT → ready → bill/payment, bill splitting and integer-paise math, waiter paging, Socket.IO reconnect/room leaks, idempotency, role escalation, and public-demo abuse. Run install, typecheck, lint, test, build, and audit; report exact results. Every finding needs file:line, evidence, impact, and a concrete fix. Then produce: an executive verdict, a scorecard (/10 for correctness, security, performance, architecture, UI/UX, portfolio readiness), a severity-ranked findings table, broken-flow repro steps, a screen-by-screen UI audit at 360/768/1440 px, a portfolio-readiness gap list (live demo, seeded data, README case study, screenshots/video, deployment, cost guardrails), and a 24-hour / 1-week / 2-week roadmap. Do not rewrite the app; recommend the smallest safe fixes and preserve multi-tenant scoping, integer paise, and the shared-package architecture. Be specific and blunt. Start with recon only.
