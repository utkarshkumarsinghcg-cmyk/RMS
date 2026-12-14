# Customer, Waiter & Kitchen Operational Audit (Agents 1, 2, 3)

## Agent 1 — Customer QR App (`/customer`, `/t/[code]`, `/qr`)
### Findings
1. **Duplicate Menu Item IDs (`m-3`, `m-4`)**: `Craft Beer` & `Avocado Crunch Salmon Bowl` both shared `'m-3'`, and `Spicy Sriracha Tuna Melt` & `Burrata Truffle Margherita Pizza` shared `'m-4'`, causing React duplicate key warnings and cart toggle collisions (`customer/page.tsx:99-145`). **Fixed** (`m-11`, `m-12`, added `'Drinks & Cocktails'` to category chips).
2. **Floating CTA Collision**: Fixed `CALL STAFF` bar (`bottom-16 z-40`) overlapped the floating Cart Review bar (`bottom-20 z-40`) whenever items were added to cart. **Fixed** by hiding the redundant bottom `CALL STAFF` bar whenever `totalCartCount > 0` while preserving the always-visible top-right `Call Staff` button.
3. **Table Context Parsing**: Reads `?table=T-XX` and `/t/[code]` path cleanly, setting dynamic `selectedTable`.
4. **Honesty Note**: Customer PWA operates as an unauthenticated table-side menu/arcade/split-bill showcase because no public unauthenticated guest order endpoint exists in `apps/api` (by security design; orders are placed by authenticated POS/waiter/KDS sessions).

---

## Agent 2 — Waiter Floor Staff (`apps/mobile`, `/orders`)
### Findings
1. **Comma-Separated Active Order Query Broken**: Mobile sent `GET /orders?status=placed,preparing,ready,served`; API matched literal string (`returnedCount: 0`). **Fixed** in `OrderService.listOrders` & `listOrdersQuerySchema` (`$in` split).
2. **Paginated Payload Shape Unwrap Bug**: `GET /orders` and `GET /invoices` return `{ orders, meta }` and `{ invoices, meta }`; `MobileApi` returned the wrapper instead of the array. **Fixed** in `apps/mobile/src/lib/api.ts`.
3. **Order & Bill Contract Drift**: Mobile screens read `_id`, `priceSnapshot`, `modifiersSnapshot`, and `'SETTLED'` while backend serialized `id`, `priceInPaise`, `modifiers`, and `InvoiceStatus.PAID` (`'paid'`). **Fixed** across `history.tsx`, `[id].tsx`, `[id]/bill.tsx`, `tables/[id].tsx`, `SocketContext.tsx`.
4. **Cart Contamination Across Tables**: Switching tables in `CartContext` retained previous table items. **Fixed** (`setActiveTable` clears cart when `tableId` changes).
5. **Waiter Permission Alignment**: Granted `Permissions.KITCHEN_VIEW` and `Permissions.STAFF_ATTENDANCE_MANAGE` to `SystemRoles.WAITER` so floor staff can view ready KDS tickets (`GET /kitchen/tickets` -> `200`, previously `403`) and punch in legitimately, while remaining blocked (`403`) from `/invoices`, `/staff`, `/reports`, and `/audit-logs`.

---

## Agent 3 — Kitchen Display System (`apps/web/src/app/kitchen/page.tsx`, `kot.service.ts`)
### Findings
1. **Mock Tickets Only**: `/kitchen` previously rendered hardcoded `initialTickets` and never called `PATCH /kitchen/tickets/:id/status`. **Fixed**: loads real `GET /api/v1/kitchen/tickets` with station & status filters, dispatches status transitions (`NEW -> PREPARING -> READY -> SERVED` + `Recall to Ready`), and renders explicit auth-required prompt if 401.
2. **Urgency Color & Touch Target Defect**: Tickets older than 10 minutes fell into `isAmberTheme` (`bg-amber-400`) instead of critical red alert, and bump buttons lacked 64px KDS height. **Fixed**: `>= 10m` now renders `bg-red-600 text-white` (`URGENT`), `5–10m` / `PREPARING` renders Amber, others Emerald; action buttons use `min-h-[64px]`.
3. **KOT Cancellation & Resurrection Hole**: Cancelling an order left active KOT tickets alive (`kitchen` could still mark them `ready`, resurrecting parent order status, and `Order` errors swallowed KOT failures). **Fixed**: `OrderService.createOrder` rolls back on KOT failure; cancelling an order cascades `KotStatus.CANCELLED` to active tickets and emits `kitchen.ticket.status_changed`; `VALID_KOT_TRANSITIONS[CANCELLED] = []` returns `409` on resurrection attempts.
