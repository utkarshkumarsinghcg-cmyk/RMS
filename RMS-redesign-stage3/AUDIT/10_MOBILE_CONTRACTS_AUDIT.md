# Mobile Client & API Contract Audit (`apps/mobile`)

## 1. Schema & Serialization Contract Fixes
1. **Unwrapping Paginated Lists (`src/lib/api.ts`)**: `GET /orders` returns `{ orders, meta }` and `GET /invoices` returns `{ invoices, meta }`. Added `Array.isArray(res) ? res : res?.orders || []` (and `.invoices`) in `MobileApi.getOrders` & `MobileApi.getInvoices`.
2. **DTO Field Alignment**:
   - `order._id` -> `order.id || order._id` across `orders/history.tsx`, `orders/[id].tsx`, `orders/[id]/bill.tsx`, `tables/[id].tsx`, `tables/index.tsx`, `SocketContext.tsx`.
   - `item.priceSnapshot` -> `item.priceInPaise ?? item.priceSnapshot ?? 0` across `orders/[id].tsx`, `orders/[id]/bill.tsx`, `tables/[id].tsx`.
   - `item.modifiersSnapshot` -> `item.modifiers ?? item.modifiersSnapshot ?? []`.
   - `InvoiceStatus.SETTLED` -> `paymentStatus === 'PAID' || paymentStatus === 'SETTLED'` in `orders/[id]/bill.tsx`.
   - `review.tsx`: sends `modifierGroupId: m.groupId`, `name`, `optionName` without trusting/requiring client-controlled modifier pricing.
3. **Comma-Separated Status Filter**: `useTableOrdersQuery` calls `/orders?status=placed,preparing,ready,served` — fixed server-side in `OrderService.listOrders` & `listOrdersQuerySchema`.

---

## 2. Security, Network & Honesty Fixes
1. **Removed Hardcoded LAN IP (`192.168.1.195`) & Enforced HTTPS in Prod (`src/lib/api.ts`)**:
   - Uses `Storage.getApiUrl()`, `process.env.EXPO_PUBLIC_API_URL`, dev Metro host, or `10.0.2.2:5000` (Android) / `localhost:5000`.
   - Production non-dev builds reject insecure `http://` URLs with `INSECURE_API_URL`.
2. **Refresh Token Rotation Storage**: `request()` now saves `refreshData.data.refreshToken` alongside `accessToken` when silent 401 refresh succeeds.
3. **Cart Table-Switch Isolation (`CartContext.tsx`)**: Switching `activeTableId` resets draft items automatically so orders never bleed between tables.
4. **Honest Attendance & Offline Handling (`app/(app)/index.tsx`, `app/(app)/tables/index.tsx`)**:
   - Removed fake initial `hasPunchedIn = true`, fake `06:15 PM`, and silent `try/catch/finally` success fake-out. Shift check-in starts pending and only marks verified upon HTTP 201 response from `POST /api/v1/staff/attendance/check-in`.
   - Replaced hardcoded fake `fallbackTables` / `fallbackTickets` and permanent `"Online · Realtime Connected"` text with live Socket status (`isConnected` / `isConnecting` / error) and retry banners.
