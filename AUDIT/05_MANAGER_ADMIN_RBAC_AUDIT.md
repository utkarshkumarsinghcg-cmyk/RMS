# Manager, Admin & RBAC Isolation Audit (Agents 4 & 5)

## Agent 4 — Manager Operations & Financial Accuracy
### Findings
1. **Dashboard & Reports Silent Mock Fallback**: `/dashboard` and `/reports` previously silently rendered hardcoded ₹24,850 demo numbers on 401/network failure; `/dashboard` rendered fake static tables and 3 hardcoded employee attendance photos plus a duplicate non-functional bottom-right AI button. **Fixed**: removed fake fallbacks, removed duplicate AI button, wired live `/reports/dashboard-kpi`, `/tables`, `/orders?limit=6`, `/staff/attendance`, and `/reports/sales` with explicit error/empty states and shared `formatPaise`.
2. **Manager Copilot (`ManagerAICopilot.tsx`)**: Previously returned hardcoded *"10 bookings for Wednesday, August 12"* canned text regardless of database state, and excluded `'branch_manager'` from role visibility. **Fixed**: queries live `/reports/dashboard-kpi`, `/tables`, `/orders`, and `/menu/items`, accepts `branch_manager`, and displays `"Rule-based Helper · Non-LLM"`.
3. **Sales & KPI Aggregation Accuracy**:
   - `ReportService.getSalesReport` previously included voided/cancelled docs and ignored `RefundModel` entries. **Fixed**: excludes `InvoiceStatus.VOIDED` & `OrderStatus.CANCELLED`, aggregates `RefundModel` documents in period, validates date strings, clamps range to `<= 366` days, and formats daily buckets using business timezone (`Asia/Kolkata`).
   - `ReportService.getDashboardKpi` omitted `branchIds` authorization check for non-owners. **Fixed**.
4. **Menu / Settings / Orders / Invoices / QSR / Staff Screens**: All wired end-to-end to real `/api/v1/*` endpoints via relative Next.js proxy + `apiFetch`.
5. **Release 2 Hotel Screens (`/guests`, `/reservations`, `/rooms`, `/room-types`)**: Labeled explicitly with `"Sample Preview Data"` badges so no preview screen impersonates wired persistence.

---

## Agent 5 — Administrator, Staff Lifecycle, Multi-Branch & Audit Logs
### Findings
1. **TopBar Branch Switching & Sidebar Business Name**: Previously `'Grand Palm Hospitality'` and branch switcher kept local component state with failing `localhost:5000` call swallowed by empty `catch`. **Fixed**: `AuthContext` loads real `user`, `scope`, `business`, `branches` via `/auth/me`; `TopBar` switches branch cleanly via `/branches/switch` and refreshes session; `Sign Out` calls `POST /api/v1/auth/logout`.
2. **Staff Invitation Security (`P0-03`)**: Fixed manager->owner privilege escalation (`403 FORBIDDEN_ROLE_ESCALATION`), eliminated `TempPassword123!`, introduced `'invited'` membership state + SHA-256 `inviteTokenHash` + `/accept-invite` onboarding page.
3. **Self-Harm / Sole Owner Guards & Token Revocation**: Blocked self-demotion (`CANNOT_DEMOTE_SELF`), self-suspension (`CANNOT_REMOVE_SELF`), and removing/demoting the sole owner (`SOLE_OWNER_REQUIRED`). Suspending staff or updating role increments `user.tokenVersion`, invalidating active JWT & Socket sessions immediately.
4. **Owner Multi-Branch Provisioning**: `BranchService.createBranch` now updates active `OWNER` memberships via `$addToSet: { assignedBranchIds: branch._id }`, enabling immediate branch switching via both `/auth/switch-branch` and `/branches/switch`.
5. **Audit Log API**: Added `GET /api/v1/audit-logs` protected by `Permissions.AUDIT_VIEW`, scoped by `businessId` and branch assignments, with pagination & entity filters.
