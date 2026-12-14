# 01 — Project Architecture & System Discovery

**Repository:** `c:\Users\utkarsh kumar singh\OneDrive\Desktop\NativeAssigment` (`rms-monorepo`)
**Branch:** `chore/10-10-hardening`
**Discovery Date:** 2026-12-06

---

## 1. Application Architecture

RMS is a pnpm workspaces monorepo delivering a multi-tenant Restaurant, Hotel & Café Management System built on a shared backend API, Socket.IO realtime server, and MongoDB database.

```
┌────────────────────────────────────────────────────────────────────────────┐
│                              CLIENTS                                       │
│  apps/web (Next.js 15.5.29 / React 19.3.1 / Tailwind 3.4)                  │
│   ├── Auth: /login, /forgot-password, /reset-password                      │
│   ├── Dashboard (AppShell): /dashboard, /tables, /orders, /invoices,       │
│   │   /menu, /staff, /reports, /qsr, /guests, /reservations, /rooms,       │
│   │   /room-types, /settings                                               │
│   ├── Kitchen Display System (KDS): /kitchen                               │
│   ├── Customer QR Ordering: /customer, /t/[code]                           │
│   └── QR Hub: /qr                                                          │
│                                                                            │
│  apps/mobile (Expo SDK 58 / React Native 0.88 / Expo Router 58 / Web)      │
│   ├── (auth)/login, (auth)/select-branch                                   │
│   └── (app)/index, tables, tables/[id], menu, orders/*, notifications      │
│                                                                            │
│  apps/kitchen (TypeScript workspace stub — actual KDS UI lives in web)     │
└───────────────────────────────┬───────────────────────┬────────────────────┘
                                │ REST (/api/v1/*)      │ Socket.IO
                                ▼                       ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                         BACKEND: apps/api (Port 5000)                      │
│  Express 4.21 + TypeScript 5.8 + Mongoose 8.12 + Socket.IO 4.8             │
│  Layering: Route -> Middleware -> Controller -> Service -> Mongoose Model  │
│  Auth: Dual-mode (httpOnly access_token/refresh_token cookies + Bearer)    │
│  Security: Helmet, CORS allowlist, express-rate-limit, Zod validation      │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                       PERSISTENCE: MongoDB (rms_dev)                       │
│  Local Topology: Standalone mongod (v8 / wire 27, no replica set configured│
│  — multi-doc transactions unavailable locally unless replica set enabled)  │
└────────────────────────────────────────────────────────────────────────────┘
                                ▲
                                │
┌───────────────────────────────┴────────────────────────────────────────────┐
│                        SHARED PACKAGES (packages/*)                        │
│  @rms/constants   - SystemRoles, Permissions, Order/KOT/Table/Invoice enums│
│  @rms/types       - AuthScope, ApiErrorResponse, DTO/Socket interfaces     │
│  @rms/validators  - Shared Zod schemas (mongoId, paise, auth, orders, etc.)│
│  @rms/config      - Shared tsconfig & Prettier settings                    │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technologies & Verified Versions |
|---|---|
| **Monorepo / Tooling** | `pnpm@11.6.0`, TypeScript `5.8.2`, ESLint `9.23` (`eslint.config.mjs`), Prettier `3.5.3` |
| **API (`@rms/api`)** | Node.js, Express `4.21.2`, Mongoose `8.12.0`, Socket.IO `4.8.1`, Zod `3.24.2`, `jsonwebtoken` `9.0.2`, `bcryptjs` `3.0.3`, `helmet` `8.0.0`, `express-rate-limit` `8.7.5`, Vitest `5.1.2`, Supertest `7.3.2` |
| **Web (`@rms/web`)** | Next.js `15.5.29`, React `19.3.1`, ReactDOM `19.3.1`, Tailwind CSS `3.4.17`, Lucide React `0.477.0` |
| **Mobile (`@rms/mobile`)** | Expo `58.1.0`, React Native `0.88.1`, React `19.3.0`, Expo Router `58.0.33`, `@tanstack/react-query` `5.108.4`, `expo-image-picker` `58.0.10`, `expo-secure-store` `58.0.3`, `socket.io-client` `4.8.4` |
| **Kitchen (`@rms/kitchen`)** | Placeholder package; live KDS UI served via `apps/web/src/app/kitchen/page.tsx` |

---

## 3. Feature Inventory

| Module | Intended Scope | Actual Observed State |
|---|---|---|
| **Auth & Sessions** | Register, login, logout, refresh, branch switch, forgot/reset password, `/me` | Implemented in API; `forgotPassword` hash fix partially present in working tree; refresh/logout do not revoke tokens; web `/dashboard` unguarded |
| **Business & Branches** | Business settings, branch CRUD, branch switching | Implemented in API; `TopBar.tsx` on web uses hardcoded branch IDs `'1'`/`'2'` and ignores errors |
| **Staff & Attendance** | Invite staff, update role, suspend, attendance check-in & listing | **Broken/Insecure**: attendance routes are public and unscoped; `inviteStaff` allows manager->owner escalation with `TempPassword123!`; mobile selfie/GPS check-in is simulated |
| **Menu & Modifiers** | Categories, menu items, availability toggle, modifier groups, upload URL | Implemented in API; unbounded queries & unescaped `$regex`; web `menu/page.tsx` uses client mock state |
| **Tables & Floor** | Table CRUD, status state machine, floor layout, QR tent cards | Implemented in API; `PATCH /tables/:id` lacks Zod schema; web `tables/page.tsx` fails Next.js production build & uses local state |
| **Orders & KOT** | Dine-in/takeaway/delivery orders, integer paise totals, auto KOT generation, Socket.IO emit | Implemented in API; trusts client modifier prices (`priceInPaise`); non-unique idempotency index; KOT failures swallowed |
| **Billing & Refunds** | Order checkout -> invoice, cash/card/UPI payments, refunds, audit log | Implemented in API; checkout lacks order status guard; payments race-prone (`+=`); refunds lack cumulative/idempotency guard |
| **Reports** | Dashboard KPI, daily sales aggregation | Implemented in API; UTC date boundary bug vs `Asia/Kolkata`; web `reports/page.tsx` and `dashboard/page.tsx` hit relative `/api/v1` without rewrite and fall back to mock numbers |
| **Hotel (R2)** | Room types, rooms, guests, reservations, check-in/out, folios, housekeeping | Implemented in API (`hotel.routes.ts`); web UI pages are static mockups |
| **Customer QR & AI** | `/t/[code]`, `/customer`, `ManagerAICopilot` | Visually built UI, hardcoded client menu/prices/canned AI responses |

---

## 4. User Roles & Permissions (`@rms/constants`)

- **9 `SystemRoles`**: `platform_admin`, `owner`, `branch_manager`, `cashier`, `waiter`, `chef`, `receptionist`, `housekeeping`, `inventory_staff`.
- **31 Granular Permission Keys**: covering `business.*`, `branch.*`, `staff.*`, `menu.*`, `table.*`, `orders.*`, `kitchen.*`, `invoice.*`, `payments.*`, `reports.*`, `rooms.*`, `reservations.*`, `guests.*`, `housekeeping.*`.
- **Gap**: Missing `STAFF_ATTENDANCE_VIEW`, `STAFF_ATTENDANCE_MANAGE`, `INVOICE_VIEW`, `STAFF_VIEW`.

---

## 5. API Endpoint Inventory (`apps/api/src`)

- **Health**: `GET /health`, `GET /api/v1/health`
- **Auth (`/api/v1/auth`)**: `POST /register`, `/login`, `/logout`, `/refresh`, `/switch-branch`, `/forgot-password`, `/reset-password`; `GET /me`
- **Business (`/api/v1/businesses`)**: `GET /current`, `PATCH /current`
- **Branches (`/api/v1/branches`)**: `GET /`, `POST /`, `POST /switch`, `GET /:id`, `PATCH /:id`
- **Staff (`/api/v1/staff`)**: `POST /attendance/check-in` *(public!)*, `GET /attendance` *(public!)*, `GET /`, `POST /invite`, `PATCH /:id/role`, `DELETE /:id`
- **Menu (`/api/v1/menu`)**: `GET/POST/PATCH/DELETE /categories`, `GET /items`, `/ordering`, `/items/upload-url`, `/items/:id`, `POST /items`, `PATCH /items/:id`, `PATCH /items/:id/availability`
- **Modifiers (`/api/v1/modifiers`)**: `GET/POST /`, `GET/PATCH/DELETE /:id`
- **Tables (`/api/v1/tables`)**: `GET/POST /`, `GET/PATCH/DELETE /:id`, `PATCH /:id/status`
- **Orders (`/api/v1/orders`)**: `GET/POST /`, `GET /:id`, `PATCH /:id/status`, `POST /:id/checkout`
- **Kitchen (`/api/v1/kitchen/tickets`)**: `GET /`, `GET /:id`, `PATCH /:id/status`
- **Billing (`/api/v1/invoices`)**: `GET /`, `GET /:id`, `POST /checkout/:id`, `POST /:id/payments`, `POST /:id/refunds`
- **Reports (`/api/v1/reports`)**: `GET /dashboard-kpi`, `GET /daily-sales`
- **Hotel (`/api/v1/hotel`)**: Room types, rooms, guests, reservations, check-in/out/cancel, folios (`charge`, `payment`), housekeeping tasks

---

## 6. Database Schema Overview (`apps/api/src/models/`)

19 Mongoose models: `User`, `Business`, `Branch`, `Membership`, `Category`, `MenuItem`, `ModifierGroup`, `Table`, `Order`, `KotTicket`, `Invoice`, `Payment`, `Refund`, `AuditLog`, `Attendance`, `RoomType`, `Room`, `Guest`, `Reservation`, `HousekeepingTask` (20 models total).
- **Critical Schema Gaps**:
  - `Attendance` lacks `businessId` (no tenant isolation) and stores unvalidated `branchId` strings.
  - `Order.idempotencyKey` compound index is non-unique; `Payment.idempotencyKey` and `Refund` idempotency need unique sparse indexes.
  - `Payment` lacks `refundedAmount` field for atomic cumulative refund guards.

---

## 7. Technical Debt & Architectural Weaknesses

1. **Web Build Failure**: `apps/web` uses React `19.3.1` with Next `15.5.29` causing `tables/page.tsx#default` missing manifest failure on `next build`.
2. **Broken Web-to-API Wiring**: No Next.js rewrite `/api/v1/*`, hardcoded `localhost:5000`, silent mock fallbacks, and unguarded `(dashboard)` layout.
3. **Standalone MongoDB**: Local `mongod` is not a replica set, so naive `session.startTransaction()` calls will fail unless wrapped with standalone-safe atomic conditional updates or replica-set detection.
4. **Lint Gap**: `apps/web/package.json` still stubs `lint` with `echo`.
5. **Audit Dependencies**: `pnpm audit --prod` reports 11 vulnerabilities (`1 critical`, `6 high`, `4 moderate`), mostly inside `expo` CLI / `postcss` / `minimatch`.
