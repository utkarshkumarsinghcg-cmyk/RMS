# Master Audit Report (RMS Monorepo)

**Audit Date:** 2026-12-06  
**Branch:** `chore/10-10-hardening`  
**Scope:** End-to-end static, functional, security, performance, UX/WCAG, and concurrency audit across `apps/api`, `apps/web`, `apps/mobile`, `apps/kitchen`, and `packages/*`.  
**Environment Constraint Noted:** Local Windows host runs standalone `mongod` (`mongodb://localhost:27017`) without replica-set initialization; Chrome DevTools MCP failed to attach due to missing `DevToolsActivePort` (logged honestly in [07_UI_UX_ACCESSIBILITY_AUDIT.md](./07_UI_UX_ACCESSIBILITY_AUDIT.md)).

---

## 1. Executive Summary

Before remediation, RMS had strong architectural bones (integer-paise accounting, `route -> controller -> service -> model` layering, shared `@rms/constants`, `@rms/types`, and `@rms/validators` contracts), **but failed production readiness** due to **6 P0 security/build blockers**, **14 P1 correctness/tenancy/wiring gaps**, and critical frontend/mobile contract drift:

- Live web UI mostly returned **mock fallback data** when unauthenticated or failed to compile (`next build` crashed on `tables/page.tsx` Client Manifest).
- Public unauthenticated **attendance endpoints** allowed arbitrary PII leakage and forged manager/owner punch-ins.
- **Branch managers could invite `owner`** accounts with a hardcoded active `TempPassword123!` password.
- **Order pricing trusted client modifier prices**, cancelled orders could be checked out, and cancelled KOT tickets could be marked `ready`.
- **Concurrent payments & refunds** had a classic read-modify-write race allowing double payment beyond `grandTotal` and unlimited cumulative refunds.
- **Mobile Waiter App** queried `order._id`, `priceSnapshot`, `modifiersSnapshot`, and `InvoiceStatus.SETTLED` while backend returned `order.id`, `priceInPaise`, `modifiers`, and `InvoiceStatus.PAID`, silently dropping order lines and comma-separated status filters.

**Post-Remediation Status:**  
Every P0 and P1 issue across API, Web, and Mobile has been resolved, proven against isolated real MongoDB (`rms_audit_test_20261206` and `rms_audit_after_20261206`) via automated tests and concurrent runtime probes, and verified with `pnpm typecheck`, `pnpm lint`, `pnpm build`, and `pnpm --filter @rms/api test`.

---

## 2. Severity Findings & Closure Matrix

| ID | Sev | Component | Issue Proven Before Fix | Fix Implemented | After-Fix Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `P0-01` | P0 | `auth.service.ts` | Password reset token leakage risk | SHA-256 hash stored, dev-only console log, `tokenVersion` incremented on reset | `audit_regressions.test.ts`, `after_runtime_probe.json` (`hasResetToken: false`) |
| `P0-02` | P0 | `staff.routes.ts`, `staff.service.ts`, `Attendance.model.ts` | Unauthenticated `POST /attendance/check-in` & `GET /attendance`; cross-tenant leak (`createStatus: 201`, `leakedCount: 1`) | Moved below `authenticate`, required `STAFF_ATTENDANCE_*`, added `businessId` + `scope`-derived identity | `after_runtime_probe.json` (`401 / 401`, cross-tenant `[]`) |
| `P0-03` | P0 | `staff.service.ts`, `auth.service.ts`, `User.model.ts` | Branch Manager invited `owner` (`status: 201`); hardcoded `TempPassword123!` | Role escalation blocked (`403 FORBIDDEN_ROLE_ESCALATION`); random hash + `invited` status + `POST /auth/accept-invite` | `audit_regressions.test.ts` (`403`, `badLogin: 401`, `acceptInvite: 200`) |
| `P0-04` | P0 | `billing.service.ts`, `Refund.model.ts` | No cumulative refund cap or atomic balance guard | `RefundModel.aggregate` cumulative cap + atomic `$gte` `findOneAndUpdate` + idempotency key | `audit_regressions.test.ts` (`r1: 201, r2: 400`), `after_runtime_probe.json` (`[201, 409]`) |
| `P0-05` | P0 | `apps/web/src/app/(dashboard)/tables/page.tsx` | `next build` failed (`tables/page.tsx#default` Client Manifest error, exit 1) | Split into Server Component `page.tsx` + `'use client'` `TablesClient.tsx` | `pnpm build` exit 0 across all 24 Next.js routes |
| `P0-06` | P0 | `order.service.ts`, `menu.service.ts`, `validators` | Client-supplied modifier `priceInPaise` & cross-tenant modifier IDs accepted (`subtotal: 20000` on 0-priced mod) | Server-authoritative `ModifierGroupModel` lookup ignoring client price; tenant ownership validation on menu & orders | `after_runtime_probe.json` (`subtotal: 25000`, `foreignModStatus: 400`) |
| `P1-01` | P1 | `env.ts` | Weak default JWT secrets usable in production | Zod `superRefine` fails fast in `production` for missing/default/identical secrets & missing `ALLOWED_ORIGINS` | `tests/unit/env.test.ts` (4/4 pass) |
| `P1-02` | P1 | `Order.model.ts`, `Invoice.model.ts`, `Payment.model.ts`, `Refund.model.ts` | Sparse unique index threw `E11000` on omitted/null `idempotencyKey`; concurrent create duplicated orders | `partialFilterExpression: { idempotencyKey: { $type: 'string' } }`; omit unset key; duplicate-key dedup return | `after_runtime_probe.json` (`sameOrderId: true`) |
| `P1-03` | P1 | `billing.service.ts`, `order.service.ts` | Concurrent full payment race allowed `[201, 201]` & checkout of cancelled orders + KOT `ready` resurrection | Atomic `$expr` conditional `InvoiceModel.findOneAndUpdate`; checkout rejects `CANCELLED` (`409`); order cancel cascades `KotStatus.CANCELLED` | `after_runtime_probe.json` (`[201, 409]`, `409/409`) |
| `P1-04` | P1 | `User.model.ts`, `auth.middleware.ts`, `socket.ts` | No JWT/Socket revocation on logout, suspension, or password reset; socket skipped DB check | `tokenVersion` validated on HTTP & Socket `io.use` (`readyState === 1`); membership/branch check enforced in `socket.ts` | `audit_regressions.test.ts` (revoked token -> `401`) |
| `P1-05` | P1 | `billing.routes.ts`, `audit.routes.ts`, `branch.service.ts` | Missing `INVOICE_VIEW` & `STAFF_VIEW`; no `GET /audit-logs`; owner new branch excluded from `assignedBranchIds` | Added granular permissions + `GET /api/v1/audit-logs` + owner `$addToSet` on branch creation | `after_runtime_probe.json` (`403/403/200`, `branchSwitch: 200`) |
| `P1-06` | P1 | `errors.ts`, `regex.ts`, `validators` | Invalid ObjectId & `[` search regex crashed with `500`; Zod `.partial()` overwrote `status`/`floor` | Added `idParamSchema`, `CastError`->`400`, `escapeRegex()`, `.partial()` fixed | `after_runtime_probe.json` (`badId: 400`, `regex: 200`, floor preserved) |
| `P1-07` | P1 | `apps/web` | Direct `localhost:5000` URLs, fake mock fallbacks, fake TopBar branch switch, canned AI Copilot, `primary-*` classes | Added `/api/v1/*` proxy rewrite, `apiFetch` w/ 401 refresh, `AuthContext`, real vertical slice wiring, live KPI helper badge, `brand-*` fixes | `pnpm --filter @rms/web build` + `eslint .` (`0` errors) |
| `P1-08` | P1 | `apps/web/src/app/customer/page.tsx`, `kitchen/page.tsx` | Duplicate `'m-3'`/`'m-4'` IDs; `CALL STAFF` overlapped Cart Bar; KDS >10m urgent header rendered Amber instead of Red | Fixed unique IDs `m-1..m-12`; conditional `CALL STAFF` when cart empty; KDS `>=10m` Red `bg-red-600`, `>=64px` targets, live KDS API | `next build` & `tsc` pass |
| `P1-09` | P1 | `apps/mobile` | `_id`/`priceSnapshot`/`modifiersSnapshot`/`SETTLED` mismatches, hardcoded IP `192.168.1.195`, fake `hasPunchedIn=true` | Unified DTO adapters, unwrapped `orders`/`invoices`, cleared Cart on table switch, HTTPS prod guard, honest check-in & offline states | `pnpm --filter @rms/mobile typecheck` & `lint` (0 errors) |
| `P2-01` | P2 | Models & Reports | Missing compound query/report indexes; `getDashboardKpi` omitted branch check; `RefundModel` ignored in sales report | Added compound indexes across 6 models, timezone-aware buckets, `RefundModel` sums, branch KPI check | `GET /orders` c=100 p95 `-40.7%` (`1591ms -> 944ms`), KPI p95 `-45.1%` (`736ms -> 404ms`) |

---

## 3. Deliverable Index
- [01_PROJECT_ARCHITECTURE.md](./01_PROJECT_ARCHITECTURE.md)
- [02_IMPROVEMENT_ROADMAP.md](./02_IMPROVEMENT_ROADMAP.md)
- [04_CUSTOMER_WAITER_KITCHEN_AUDIT.md](./04_CUSTOMER_WAITER_KITCHEN_AUDIT.md)
- [05_MANAGER_ADMIN_RBAC_AUDIT.md](./05_MANAGER_ADMIN_RBAC_AUDIT.md)
- [06_QA_TEST_PLAN_AND_RESULTS.md](./06_QA_TEST_PLAN_AND_RESULTS.md)
- [07_UI_UX_ACCESSIBILITY_AUDIT.md](./07_UI_UX_ACCESSIBILITY_AUDIT.md)
- [08_SECURITY_PENTEST_REPORT.md](./08_SECURITY_PENTEST_REPORT.md)
- [09_PERFORMANCE_SCALABILITY_REPORT.md](./09_PERFORMANCE_SCALABILITY_REPORT.md)
- [10_MOBILE_CONTRACTS_AUDIT.md](./10_MOBILE_CONTRACTS_AUDIT.md)
- [11_OPTIMIZATION_AND_ARCHITECTURE_NOTES.md](./11_OPTIMIZATION_AND_ARCHITECTURE_NOTES.md)
- [12_FINAL_VERIFICATION.md](./12_FINAL_VERIFICATION.md)
