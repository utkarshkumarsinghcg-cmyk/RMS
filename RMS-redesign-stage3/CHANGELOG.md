# Changelog

All notable engineering, security, reliability, and product improvements made on `chore/10-10-hardening`.

## [Hardening Release] — 2026-12-06

### Security (API)
- Closed unauthenticated attendance endpoints (`POST /staff/attendance/check-in`, `GET /staff/attendance`), added required `businessId` + `{ businessId, branchId, punchInTime }` index on `Attendance`, and derived staff identity/role from verified JWT `scope`.
- Blocked Branch Manager -> `owner` / `platform_admin` privilege escalation on staff invite/role updates; replaced hardcoded active `TempPassword123!` with high-entropy locked hash + 72h SHA-256 `inviteTokenHash` + `invited` status + `POST /api/v1/auth/accept-invite`.
- Prevented self-demotion, self-suspension, and suspending/demoting the sole active business owner.
- Added `tokenVersion` on `UserModel`, enforcing instant JWT & Socket.IO revocation on logout, password reset, role change, and staff suspension.
- Enforced server-authoritative `ModifierGroupModel` lookup pricing on `OrderService.createOrder` and tenant ownership validation on `MenuService` modifier linking (eliminating negative/foreign modifier price injection).
- Enforced `Permissions.INVOICE_VIEW`, `Permissions.STAFF_VIEW`, `Permissions.STAFF_ATTENDANCE_VIEW/MANAGE`, `Permissions.KITCHEN_VIEW` (for waiters), and added `GET /api/v1/audit-logs` (`Permissions.AUDIT_VIEW`).
- Hardened `env.ts` fail-fast validation for production JWT/CORS config, pinned `HS256` on JWT verify, escaped user `$regex` filters via `escapeRegex()`, added `idParamSchema` validation & `CastError`/`E11000`/`SyntaxError` handling in `errors.ts`.

### Ledger, Orders & Database Performance
- Replaced `sparse` unique idempotency indexes with `{ unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }` on `Order`, `Invoice`, `Payment`, and `Refund`; omitted undefined keys to stop `E11000 null` errors and deduplicated concurrent requests cleanly.
- Added `runWithOptionalTransaction()` + atomic `$expr` `findOneAndUpdate` balance guards on payments and refunds, plus `RefundModel.aggregate` cumulative refund caps and idempotency support.
- Blocked invoice checkout for cancelled orders (`409 ORDER_CANCELLED`), stopped swallowing KOT creation failures, and cascaded `OrderStatus.CANCELLED` to active KOT tickets (`KotStatus.CANCELLED`).
- Added compound query/report indexes across `Order`, `Invoice`, `Payment`, `Refund`, `KotTicket`, `AuditLog`, `User`, and `Attendance`.
- Hardened `ReportService` (branch KPI access check, `RefundModel` sums, voided/cancelled exclusion, 366-day max range, business timezone daily buckets).
- Updated `BranchService.createBranch` so active owners automatically gain `assignedBranchIds` membership access and can switch branches immediately.

### Web (`apps/web`) & Accessibility
- Split `/tables/page.tsx` into Server Component + `TablesClient.tsx`, fixing Next.js 15 Client Manifest build failure (`pnpm --filter @rms/web build` exits `0` across all 24 routes).
- Added Next.js `/api/v1/*` proxy rewrite, `src/lib/api.ts` (401 refresh+retry, shared `formatPaise`), `src/context/AuthContext.tsx`, session guard in `AppShell`, real RBAC/module filtering in `Sidebar`, and real branch switching + Sign Out in `TopBar`.
- Wired real API vertical slice across `/login`, `/forgot-password`, `/reset-password`, `/accept-invite`, `/dashboard`, `/tables`, `/kitchen`, `/orders`, `/invoices`, `/menu`, `/staff`, `/reports`, `/settings`, `/qsr`, and `ManagerAICopilot` (honest non-LLM live KPI helper).
- Fixed KDS `>= 10m` overdue color to `bg-red-600` (`min-h-[64px]` targets), removed duplicate dashboard floating AI button, fixed undefined `primary-*` classes -> `brand-*`, fixed customer duplicate `'m-3'`/`'m-4'` IDs and `CALL STAFF` overlap, added WCAG 2.1 AA focus trap/ARIA/live region fixes on `Modal`, `Toast`, `Input`, and labeled R2 hotel pages as `"Sample Preview Data"`.

### Mobile (`apps/mobile`)
- Aligned DTO contracts (`id`, `priceInPaise`, `modifiers`, `InvoiceStatus.PAID`), unwrapped paginated `/orders` & `/invoices` arrays, cleared cart on table switch, removed hardcoded IP `192.168.1.195` & enforced HTTPS in prod builds, saved rotated refresh tokens, and replaced fake check-in / silent fallback states with honest API & Socket status.
