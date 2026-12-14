# RMS — Why the Current Logic Exists, and Which Alternatives Fit Better

> This document explains the reasoning behind the project's architecture and code-level decisions, then compares each with realistic alternatives. It is not a defense of the current implementation: several decisions are sound but incompletely implemented, and the audit report documents where they break.
>
> Companion documents: `AUDIT_REPORT.md` (what is broken) and `IMPROVEMENT_PROMPT.md` (how to fix it to 10/10).

---

## 1. How the project explains itself

The repo already has an Architecture Decision Record in `docs/decisions.md` (D1–D10) and a non-negotiable rulebook in `CLAUDE.md`. Those are the "why" statements. The table below summarizes them, then each section examines the reasoning, the alternatives, and the verdict.

| ID | Decision | Core reason |
|---|---|---|
| D1 | Multi-tenant from day one | Retrofitting tenancy causes data corruption; every row carries `businessId` / `branchId` |
| D2 | pnpm monorepo | Share types, Zod schemas, constants, and permission keys without duplication |
| D3 | MongoDB + transactions | Document model fits menus, order snapshots, event timelines; transactions for money |
| D4 | Integer paise | Avoid IEEE-754 rounding errors; 1 INR = 100 paise; server recomputes |
| D5 | KDS as protected web route | Kitchen tablets run Chromium; one deploy, no native build |
| D6 | Manual payments first | Prove invoicing/ledger/refunds before gateway webhooks and PCI scope |
| D7 | Persist first, emit second | Sockets are notifications; MongoDB is the source of truth |
| D8 | Idempotency keys | Mobile retries and double taps must not duplicate orders/payments |
| D9 | Cookies for web, Bearer for mobile | httpOnly cookies reduce XSS impact; SecureStore + Bearer fits React Native |
| D10 | Granular permission keys | Custom roles without checking raw role names in services |

These are sensible choices for a solo developer building an SMB SaaS. The audit found that the **implementation** diverges from several of them — not that the decisions themselves are wrong.

---

## 2. The ten architecture decisions in detail

### D1 — Multi-tenant from day one

**Why it is used**
- A restaurant SaaS without tenancy is a single-tenant app pretending to be a product. Adding `businessId` later means backfilling every collection, rewriting every query, and risking cross-tenant leaks during the migration.
- The shared-database, shared-schema model (a `businessId` column on every document) is the cheapest and most common model for SMB SaaS. It keeps operations simple: one Atlas cluster, one backup policy, one migration path.
- Branch scoping (`branchId`) is a second dimension because a business can have multiple outlets.

**Alternative:** database-per-tenant or schema-per-tenant.
- **Why not now:** provisioning, connection pooling, migrations, backups, and cross-tenant analytics all multiply. A solo developer does not need that operational burden at 1–50 customers.
- **When to switch:** enterprise contracts that require physical isolation, data-residency rules, or a tenant large enough to justify a dedicated cluster. Even then, a "premium tenant" can get a dedicated database while the rest stay shared.

**Verdict:** keep. The model is right; the gaps are enforcement gaps — attendance has no `businessId`, and several routes forget scope. Fix enforcement, not the model.

---

### D2 — pnpm monorepo

**Why it is used**
- One change to a Zod schema or permission key updates the API, web, mobile, and kitchen at once. That is the main defense against contract drift.
- pnpm's content-addressed store and strict node resolution keep installs fast and prevent phantom dependencies.
- A single CI run can typecheck every consumer of a shared type.

**Alternative:** polyrepo with published packages, or Nx/Turborepo.
- **Why not now:** publishing `@rms/validators` on every change adds versioning overhead and a release pipeline. Nx adds cache/orchestration complexity that a 4-app repo does not need. pnpm workspaces are enough.
- **When to switch:** multiple teams with independent release cadences, or a build graph slow enough that remote caching pays for itself.

**Verdict:** keep. It is one of the project's strongest decisions.

---

### D3 — MongoDB with transactions

**Why it is used**
- Menus, modifier groups, order line snapshots, and event timelines are naturally nested documents. MongoDB stores an order as one document instead of joining five tables.
- Flexible schema helps a product that spans restaurant, hotel, and café modules.
- MongoDB supports multi-document transactions on replica sets, which is enough for invoice + payment + order + table updates.

**Alternative:** PostgreSQL + Prisma/Drizzle.
- **Why Postgres would be better:** strong relational constraints, `NUMERIC` money, row-level locking, mature reporting SQL, and foreign keys that make orphaned records harder.
- **Why not switch now:** it is a full data-layer rewrite — models, queries, aggregations, indexes, tests, seed, and every service. The current code already works on Mongo, and the team's velocity depends on it. The audit's money bugs are not caused by Mongo; they are caused by missing transactions and guards.
- **When to switch:** if RMS becomes a real accounting/ledger product with complex reconciliation, or if reporting queries outgrow Mongo aggregations.

**Verdict:** keep Mongo, but actually use the transactions D3 promises. The current billing code does read-modify-write without a transaction (`billing.service.ts:217-291`), which violates the decision.

---

### D4 — Integer paise

**Why it is used**
- `0.1 + 0.2 !== 0.3` in JavaScript. For money, that is unacceptable. Integer paise makes addition, subtraction, and comparison exact.
- It is simple to store, index, serialize, and test. No decimal library at runtime.
- GST and percentage discounts can still be computed with explicit rounding rules (e.g., `Math.round(amount * rate / 100)`), then stored as integers.

**Alternative:** `decimal.js` / `big.js`, or Postgres `NUMERIC`.
- **Why not:** a decimal library adds a dependency and object wrapping to every calculation, and Mongo has no native decimal type. For INR with two decimal places, integer paise is exact and simpler.
- **When decimal wins:** multi-currency with fractional exchange rates, or interest calculations with more precision than 1/100.

**Verdict:** keep. This is the correct choice. The remaining work is to enforce a rounding policy and test it (tax, discounts, split remainders).

---

### D5 — KDS as a protected web route

**Why it is used**
- Kitchen displays are usually Android tablets or cheap Chromium boxes. A responsive web route means no app store, no native build, and the same deploy as the dashboard.
- It keeps the KDS close to the API and shared status colors.

**Alternative:** a native/Electron KDS app.
- **Why not:** extra packaging, code signing, auto-update, and device management for zero functional gain. A browser in kiosk mode is enough.
- **When native wins:** offline-first kitchens with unreliable Wi-Fi, or hardware integrations (printers, bump bars) that the browser cannot reach.

**Verdict:** keep the web route. But `apps/kitchen` is a one-file placeholder while the README markets a full KDS. Either delete the placeholder and document that the KDS lives in `apps/web`, or build it there. Do not ship a misleading folder.

---

### D6 — Manual payments before a gateway

**Why it is used**
- A payment gateway adds webhook verification, idempotency, settlement reconciliation, refund APIs, and PCI/compliance scope. Doing that before the ledger is correct multiplies the bugs.
- Manual cash/card/UPI recording lets the team prove invoicing, split payments, refunds, and audit trails first.

**Alternative:** Razorpay/Stripe from day one.
- **Why not:** webhook retries and signature verification are their own project. The current refund bug would be worse with real money.
- **When to add:** after the ledger invariants and reconciliation tests pass. Then add a gateway adapter behind the same `PaymentService` interface.

**Verdict:** correct sequencing. Finish the ledger before adding a gateway.

---

### D7 — Persist first, emit second

**Why it is used**
- A Socket.IO event is a notification, not storage. If the server emits before the write commits, clients can show state that does not exist.
- On reconnect, clients refetch from the API, so the database must already be correct.
- Room names encode business/branch, which makes fan-out tenant-safe.

**Alternative:** an event bus (Kafka, RabbitMQ, Redis Streams) with an outbox.
- **Why not now:** overkill for a single API instance. Socket.IO's in-process emitter is enough for a demo and early customers.
- **When to switch:** multiple API instances, guaranteed delivery, or async consumers (analytics, notifications, KOT retries). The standard upgrade is a transactional outbox + worker + Redis adapter for Socket.IO.

**Verdict:** keep. The audit's KOT bug — swallowing a generation failure and still returning `201` (`order.service.ts:212-224`) — is a direct violation of this decision. Persist order + KOT atomically or fail loudly.

---

### D8 — Idempotency keys

**Why it is used**
- Mobile networks drop. Waiters double-tap. A retry must return the original order/payment, not create a second one.
- The pattern is simple: client sends a UUID; server stores it with a unique index; a duplicate key returns the existing record.

**Alternative:** client request IDs with optimistic concurrency, or Redis locks.
- **Why not:** a unique database index is the simplest correct implementation and survives process restarts. Redis locks add infrastructure and expiry edge cases.
- **When Redis helps:** high-concurrency duplicate suppression before hitting the database, or distributed locks for non-idempotent operations.

**Verdict:** keep, but fix the implementation. `Order.model.ts:227` has a **non-unique** index, so the pre-check is race-prone. Make it unique and treat duplicate-key errors as success.

---

### D9 — Cookies for web, Bearer for mobile

**Why it is used**
- Web: httpOnly + SameSite cookies keep tokens out of JavaScript, reducing the impact of XSS.
- Mobile: React Native has no browser cookie jar; `expo-secure-store` + an `Authorization` header is the standard.
- Both tokens are short-lived access + long-lived refresh.

**Alternative:** server-side sessions for web, OAuth/OIDC for everything.
- **Why not now:** sessions require a shared store (Redis) and a session middleware; OAuth adds an identity provider, redirect flows, and cost. The current hybrid is appropriate for a small product.
- **When to switch:** SSO for enterprise customers, or if token revocation becomes a hard requirement. Then use an OIDC provider (Keycloak/Auth0/Clerk) and keep the API as a resource server.

**Verdict:** keep the hybrid, but add refresh rotation and revocation. The current logout only clears cookies (`auth.controller.ts:52-56`); a stolen refresh token remains valid for 7 days. The web app also never uses the cookie correctly for data fetches (relative `/api/v1` with no rewrite), so the "web uses cookies" decision is only half-implemented.

---

### D10 — Granular permission keys

**Why it is used**
- Roles are templates; permissions are the contract. A business can create a "cashier" who can record payments but not refund them.
- Services check `payments.refund`, not `role === 'manager'`, so custom roles work without code changes.

**Alternative:** role hierarchy (owner > manager > waiter) or ABAC/policy engine (Casbin/OPA).
- **Why not now:** a hierarchy is too coarse for restaurants (a shift lead may need refunds but not menu edits). A policy engine is overkill for a dozen permissions.
- **When ABAC wins:** multi-tenant custom policies, resource-level rules ("refund only within 24h"), or compliance requirements.

**Verdict:** keep. The audit found enforcement gaps, not a modeling problem: `GET /invoices` and `GET /staff` lack permission checks, and a manager can invite an owner. Fix the route/service checks and add a role matrix test.

---

## 3. Code-level logic: why it was written that way, and what to use instead

These are the specific patterns behind the audit findings. For each: the current logic, the plausible reason it exists, the better alternative, and why the alternative was not used (or should be now).

### 3.1 Password reset returns the token

**Current:** `forgotPassword` generates a token, stores it on the user, and returns it in the JSON response (`auth.service.ts:251-259`).

**Why it exists:** local development convenience. Without email infrastructure, returning the token lets a developer test the reset flow immediately. The comment says "Returned for dev testing convenience."

**Better logic:** generate a random token, store only its hash with an expiry, email a link containing the raw token, and always return the same generic message. Add a single-use flag and revoke on password change.
- If email is not configured yet, log the link to the server console in **development only** — never in the response, never in production.

**Why not email from day one:** it requires an SMTP provider (Resend/SES/Postmark) and a template. That is a small, well-understood integration; it is not a reason to leak tokens. For the demo, a console link in dev is acceptable.

**Verdict:** replace immediately. This is a P0, not a convenience trade-off.

---

### 3.2 Public attendance endpoints

**Current:** `POST /staff/attendance/check-in` and `GET /staff/attendance` are registered before `router.use(authenticate)` (`staff.routes.ts:20-24`). `checkIn` trusts `staffName`, `staffRole`, and `branchId` from the body; `listAttendance` ignores scope (`staff.service.ts:203-228`). `Attendance` has no `businessId`.

**Why it exists:** the mobile app needs to punch in before a full profile is loaded, and the demo needed an easy way to populate attendance. The route comment says "open or authenticated."

**Better logic:**
- Authenticate first. The staff identity comes from the token, never the body.
- Add `businessId` and `branchId` to the model; scope every read.
- Require `STAFF_ATTENDANCE_VIEW` / `STAFF_ATTENDANCE_MANAGE` permissions.
- For anti-proxy: require a server-validated selfie and GPS geofence, or a rotating QR at the branch. Store the evidence, not just a URL.

**Alternative:** biometric device, NFC tag, or Wi-Fi/geofence check-in.
- **Why not now:** hardware and installation cost. GPS + selfie + geofence is the right MVP, but it must be real, not `hasPunchedIn = true`.
- **When biometric wins:** high-theft environments or enterprise clients with existing devices.

**Verdict:** authenticate and scope now; implement real evidence next.

---

### 3.3 Staff invite with a shared password

**Current:** `inviteStaff` creates an active user with `TempPassword123!` (`staff.service.ts:69-71`). The invite schema accepts any `SystemRoles`, so a manager with `STAFF_INVITE` can create an `owner`.

**Why it exists:** it is the fastest way to make the demo work without an email/invite flow. The manager can hand the password to the new hire.

**Better logic:**
- Create the user in `invited` state with no password.
- Generate a one-time invite token (hashed at rest, 24–72h expiry).
- Email a link; the user sets a password and activates the account.
- Enforce an invitable-role allowlist: owner can invite anyone; manager can invite manager/waiter/chef/cashier but not owner/platform_admin.
- Audit every invite with actor and role.

**Alternative:** SSO/SCIM provisioning.
- **Why not now:** SMB restaurants do not have identity providers. Invite links are the right fit.
- **When SSO wins:** hotel chains and enterprise groups.

**Verdict:** replace immediately. A known shared password plus role escalation is a full tenant takeover.

---

### 3.4 Refunds have no cumulative guard

**Current:** `refundPayment` checks only `input.amount > payment.amount` (`billing.service.ts:345-347`), then creates a refund and decrements `invoice.paidAmount`. It does not check prior refunds or require an idempotency key.

**Why it exists:** the happy-path test covers one refund. The check "cannot exceed the original payment" felt sufficient.

**Better logic:**
- Track `refundedAmount` on the payment (or sum refunds in a transaction).
- Reject when `refundedAmount + amount > payment.amount`.
- Require an idempotency key on refunds; unique index on `(businessId, idempotencyKey)`.
- Write the refund, payment update, invoice update, and audit log in one transaction.

**Alternative:** event-sourced ledger where refunds are negative entries and the balance is derived.
- **Why not now:** event sourcing is a larger architectural commitment. A guarded counter plus append-only refund records is enough.
- **When event sourcing wins:** multi-gateway reconciliation, chargebacks, and accounting exports.

**Verdict:** add the cumulative guard and idempotency now. This is P0.

---

### 3.5 Checkout accepts cancelled orders

**Current:** `checkoutOrder` fetches the order by tenant and checks for an existing invoice, but never checks `order.status` (`billing.service.ts:67-87`).

**Why it exists:** the flow assumes the caller only checks out a served order. The UI hides the button for cancelled orders, so the server was not guarded.

**Better logic:** a small order state machine. Allow checkout only from `placed`, `preparing`, `ready`, or `served`; reject `draft`, `cancelled`, and `closed` with `409 INVALID_ORDER_STATE`. The same guard belongs in the service, not the UI.

**Alternative:** event-driven choreography where checkout listens for `OrderServed`.
- **Why not now:** a synchronous guard is simpler and easier to test. Events can come later for analytics.

**Verdict:** add the guard and a test. P1 now, P0 if the invoice can be paid.

---

### 3.6 Modifier prices come from the client

**Current:** `createOrder` sums `mod.priceInPaise` from the request (`order.service.ts:131-155`); the validator accepts arbitrary modifier names and prices (`validators/src/index.ts:183-187`).

**Why it exists:** the client already knows the selected modifier and its display price, so sending it seemed convenient. It also avoids an extra lookup.

**Better logic:** the client sends modifier **IDs** (or group + option IDs). The server loads the menu item's modifier groups, validates the selection, and uses canonical prices. Unknown or unavailable modifiers are rejected.

**Alternative:** a pricing microservice or rules engine.
- **Why not now:** the menu is already in MongoDB; a service lookup is enough.
- **When a pricing engine wins:** complex promotions, happy hours, and franchise-level pricing.

**Verdict:** resolve server-side. This is a money-integrity P0.

---

### 3.7 Idempotency is checked before insert, but the index is not unique

**Current:** `createOrder` does a `findOne` by idempotency key, then creates (`order.service.ts:62-66`). The compound index is `{ sparse: true }` but not `{ unique: true }` (`Order.model.ts:227`).

**Why it exists:** the pre-check handles the common retry case. The index was probably added for lookup speed, not uniqueness.

**Better logic:** a unique compound index on `(businessId, branchId, idempotencyKey)`. On duplicate-key error, fetch and return the existing record. This is race-safe without a distributed lock.

**Alternative:** Redis `SETNX` with a TTL.
- **Why not:** the database is the source of truth and already stores the key. Redis adds a dependency and expiry edge cases.
- **When Redis helps:** very high write concurrency or cross-service idempotency.

**Verdict:** make the index unique. P1.

---

### 3.8 Payment uses read-modify-write

**Current:** `invoice.paidAmount += input.amount` (`billing.service.ts:241`), with a prior read of `remainingBalance` (`:217`). Two concurrent payments can both pass the check and overwrite each other.

**Why it exists:** Mongoose documents make `+=` natural, and the happy-path tests are sequential.

**Better logic:** a transaction with a conditional update:
- `findOneAndUpdate({ _id, paidAmount: { $lte: grandTotal - amount } }, { $inc: { paidAmount: amount } })`
- Or a transaction that reads, validates, and writes with a version check.
- Create the Payment record in the same transaction; emit the socket event after commit.

**Alternative:** an append-only payment ledger and derive `paidAmount` by aggregation.
- **Why not now:** it is a bigger change, but it is the most robust long-term design. A guarded counter is a good intermediate.
- **When the ledger wins:** refunds, chargebacks, and reconciliation.

**Verdict:** transaction + atomic guard now. P1.

---

### 3.9 Tenant scoping is application-level

**Current:** services add `businessId` and `branchId` to queries manually. There is no database-enforced row-level security. Most services do it correctly; attendance and a few routes do not.

**Why it is used:** MongoDB has no row-level security. Application-level scoping is the standard pattern for shared-schema SaaS, and it keeps queries simple.

**Alternative:** database-per-tenant, or a Mongoose plugin that injects scope automatically.
- **Why not now:** DB-per-tenant is operationally heavy. A plugin is possible, but it can hide explicit scope and make exceptions harder.
- **When a plugin wins:** once the query surface is stable and you want a safety net against forgotten filters.

**Verdict:** keep explicit scoping, add a lint/test convention: every service method takes `scope`, and every test includes a cross-tenant case. Consider a `tenantPlugin` later as defense in depth.

---

### 3.10 The web is mock-first

**Current:** most dashboard screens use hardcoded arrays; invoice payment/refund only mutate local state. The dashboard/reports fetch relative `/api/v1` URLs, fail because there is no rewrite, and silently keep fallback data.

**Why it exists:** it is a design/showcase strategy. Building the UI against realistic mock data is faster than wiring every endpoint, and it lets the developer demonstrate visual design before the backend is complete.

**Better logic:**
- Pick **one vertical slice** and wire it end-to-end: login → tables → order → KOT → invoice → payment.
- Use TanStack Query (already in `CLAUDE.md`) for server state, with explicit loading/error/empty states.
- Use MSW or a `DEMO_MODE` flag for the remaining screens, and label them "Demo data". Never silently fall back to fake financial numbers.
- Put the API base URL in `NEXT_PUBLIC_API_URL` and use Next rewrites/proxy so cookies work.

**Alternative:** build a separate Storybook/design showcase for mock screens.
- **Why not now:** it duplicates the app. A visible "Demo" badge is cheaper and more honest.
- **When Storybook wins:** a design system team or component library product.

**Verdict:** wire one real slice, label the rest. This is the single biggest portfolio fix.

---

## 4. Stack alternatives — a decision matrix

| Layer | Current | Alternative | Why not switch now | When to switch |
|---|---|---|---|---|
| Database | MongoDB + Mongoose | PostgreSQL + Prisma | Full data-layer rewrite; current document model fits orders/menus; money bugs are fixable with transactions | Complex ledger/reporting, strong relational constraints, or accounting-grade reconciliation |
| API framework | Express | NestJS / Fastify / tRPC | Express is simple and already structured; Nest adds decorators/DI; tRPC limits non-TS clients | Team growth, need for DI/guards, or a TypeScript-only client fleet |
| API style | REST | GraphQL / tRPC | Mobile and potential third parties benefit from REST/OpenAPI; GraphQL adds schema/resolver complexity | Many heterogeneous clients or aggressive over/under-fetching |
| Web | Next.js App Router | Vite SPA / Remix | Next gives routing, SSR, and deployment; the build issue is a version bug, not a framework flaw | If SEO/SSR is irrelevant and you want a pure SPA |
| Mobile | Expo | Bare React Native / Flutter | Expo gives OTA, SecureStore, and fast iteration; no native modules needed yet | Heavy native integrations, Bluetooth printers, or custom SDKs |
| Auth | Custom JWT + cookies | Clerk / Auth0 / Keycloak | Cost and vendor lock-in; the current model is close to correct | SSO, enterprise compliance, or outsourced identity |
| Realtime | Socket.IO | SSE / Ably / Pusher / Redis Streams | Socket.IO is enough for one instance; managed services add cost | Multi-instance fan-out, guaranteed delivery, or global scale |
| Jobs | Inline | BullMQ / outbox worker | No Redis/worker yet; inline is fine for low volume | KOT retries, emails, report generation, webhooks |
| State | Local state + mocks | TanStack Query + Zustand | TanStack is already the stated plan; local state caused the fake-data problem | Now, for server state |
| Testing | Vitest + Supertest | Playwright + Testcontainers | API tests are fast and valuable; E2E adds setup time | Now for one critical web flow; later for mobile |
| Deploy | None | Vercel + Render/Railway + Atlas | No pipeline exists; managed is fastest for a portfolio | Immediately |
| Payments | Manual | Razorpay / Stripe | Ledger must be correct first | After refund/idempotency fixes |
| AI | Canned text | OpenAI / Gemini / local | Cost, keys, and safety; canned text is dishonest if labeled AI | When there is a real use case and a cost cap |

**Rule of thumb:** do not switch a layer to fix a bug that the current layer can fix. The audit's P0s are implementation gaps, not evidence that MongoDB, Express, Next.js, or Expo were wrong choices.

---

## 5. What to keep, change, and defer

| Keep | Change | Defer |
|---|---|---|
| pnpm monorepo and shared packages | Password reset delivery | Postgres migration |
| Integer paise | Attendance auth + tenant key | Event sourcing |
| Route → controller → service layering | Invite role allowlist + invite tokens | SSO/OIDC |
| Zod validators | Refund cumulative guard + idempotency | Payment gateway |
| Immutable invoice snapshots | Checkout state guard | Redis/BullMQ |
| Persist-then-emit | KOT atomicity/retry | DB-per-tenant |
| Granular permission keys | Route permission coverage | Native KDS |
| Socket room scoping | Payment transaction/atomic update | Microservices |
| Visual design system | Web API wiring + one real slice | GraphQL/tRPC |
| Integration tests | Real lint + CI + E2E | Kubernetes |

---

## 6. What "10/10" means for this project

A 10/10 does **not** mean "every feature imaginable." It means every claim is true, every critical path is safe, and a stranger can run it.

| Dimension | 10/10 criterion |
|---|---|
| Security | Zero open P0/P1; every route authenticated + authorized; cross-tenant tests pass; secrets fail fast; no token leaks |
| Correctness | State machines enforced; ledger invariants hold under concurrency; idempotency race-safe; money rounding tested |
| Performance | p95 < 300 ms on seeded data; every list paginated; Lighthouse mobile ≥ 90 |
| Architecture | Layering preserved; shared packages only; transactions where multiple collections change; no duplicated logic |
| UI/UX | Every primary screen is real or visibly labeled demo; loading/error/empty states; WCAG 2.1 AA on core flows |
| Portfolio | Fresh clone < 15 min; deployed HTTPS demo; seeded roles; reset path; honest README; 90-second video; CI badge |
| Testing | Unit + integration + one E2E vertical slice; security and money tests; CI runs them |
| Operations | Health check, structured logs, graceful shutdown, backup/seed/reset documented |

The prompt in `IMPROVEMENT_PROMPT.md` turns this into an execution plan.
