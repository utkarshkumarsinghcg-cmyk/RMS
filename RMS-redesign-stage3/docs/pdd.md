# RMS – Product Design Document (PDD)

**Product**: RMS – Restaurant · Hotel · Café Management System  
**Version**: 1.0 (Companion to the PRD)  
**Status**: Approved Technical Source of Truth  

---

## 1. System Architecture & Topology

```
+-------------------------------------------------------------------------+
|                              CLIENTS                                    |
|  +--------------------+  +--------------------+  +--------------------+ |
|  |   apps/web         |  |   apps/mobile      |  |   apps/kitchen     | |
|  |   Next.js (App)    |  |   Expo / RN        |  |   Protected Route  | |
|  +---------+----------+  +---------+----------+  +---------+----------+ |
+------------|-----------------------|-----------------------|------------+
             |                       |                       |
             v                       v                       v
+-------------------------------------------------------------------------+
|                        BACKEND: apps/api                                |
|  - REST Endpoints (/api/v1/*)                                           |
|  - Socket.IO Realtime Server (Rooms: business:{id}:branch:{id}:{scope}) |
|  - Rate Limiting, Request Logging, Central Error Handling               |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                        SHARED PACKAGES                                  |
|  - packages/types: Shared TypeScript types & interfaces                 |
|  - packages/validators: Zod schemas for all requests/events             |
|  - packages/constants: Status enums, permission keys, socket events     |
|  - packages/config: Shared tsconfig, ESLint, Prettier rules             |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                        DATA PERSISTENCE                                 |
|  - MongoDB Atlas (Replica Set / Transactions enabled)                   |
|  - Mongoose ODM with Tenant & Branch Scoped Indexes                     |
+-------------------------------------------------------------------------+
```

---

## 2. Backend Architecture Pattern

Every feature module strictly follows:
`route -> controller -> service -> repository/model -> validation`

1. **Routes (`routes/*.ts`)**: Mount endpoints and chain middlewares (`authenticate`, `resolveTenantScope`, `validate(schema)`).
2. **Controllers (`controllers/*.ts`)**: Unpack validated params/body, invoke service methods, return standardized JSON response `{ success: true, data }`.
3. **Services (`services/*.ts`)**: Execute business logic, check granular permissions (`requirePermission(scope, 'orders.create')`), coordinate database transactions, trigger audit logs, and emit Socket.IO events.
4. **Repositories / Models (`models/*.ts`)**: Mongoose schemas and queries. Every query must receive `{ businessId, branchId }` context from the verified token scope.

---

## 3. Data Design & Core Collections

### Tenancy and Indexing Rules
- Every business document contains `businessId: ObjectId`.
- Every branch-level document contains `businessId: ObjectId` and `branchId: ObjectId`.
- Compound indexes: `{ businessId: 1, branchId: 1, status: 1, createdAt: -1 }`.
- Financial values are stored as **integer paise** (e.g., ₹149.50 = `14950`).

### Core Collections (R1)
1. **users**: `email`, `passwordHash`, `name`, `phone`, `isActive`, `createdAt`.
2. **businesses**: `name`, `currency` (default "INR"), `timezone`, `taxSettings` (GST/VAT rates), `modules` (restaurant, hotel, cafe), `createdAt`.
3. **branches**: `businessId`, `name`, `code`, `address`, `phone`, `isActive`.
4. **memberships**: `userId`, `businessId`, `roleId`, `assignedBranchIds[]`, `status` (`active`, `invited`, `suspended`).
5. **roles**: `businessId` (null for default system templates), `name`, `permissions[]`.
6. **categories**: `businessId`, `branchId`, `name`, `sortOrder`, `isActive`.
7. **menuItems**: `businessId`, `branchId`, `categoryId`, `name`, `description`, `price` (paise), `taxCategoryId`, `imageUrl`, `isAvailable`, `modifierGroupIds[]`.
8. **modifierGroups**: `businessId`, `name`, `minSelect`, `maxSelect`, `options: [{ name, priceInPaise }]`.
9. **tables**: `businessId`, `branchId`, `number`, `capacity`, `floor`, `status` (`free`, `occupied`, `bill_requested`).
10. **orders**: `businessId`, `branchId`, `tableId`, `orderType` (`dine_in`, `takeaway`, `delivery`), `status` (`draft`, `placed`, `preparing`, `ready`, `served`, `closed`, `cancelled`), `items[]`, `subtotal`, `taxTotal`, `serviceCharge`, `discountTotal`, `grandTotal`, `idempotencyKey`, `createdBy`.
11. **orderItems**: Sub-document with `menuItemId`, `nameSnapshot`, `priceSnapshot`, `quantity`, `modifiersSnapshot[]`, `kitchenStatus` (`new`, `accepted`, `preparing`, `ready`).
12. **kotTickets**: `businessId`, `branchId`, `orderId`, `ticketNumber`, `station`, `items[]`, `status` (`new`, `accepted`, `preparing`, `ready`, `served`), `timestamps`.
13. **invoices**: `businessId`, `branchId`, `orderId`, `invoiceNumber`, `linesSnapshot[]`, `subtotal`, `taxTotal`, `discountTotal`, `grandTotal`, `status` (`unpaid`, `partially_paid`, `settled`, `voided`), `settledAt`.
14. **payments**: `businessId`, `branchId`, `invoiceId`, `method` (`cash`, `card`, `upi`), `amount` (paise), `status` (`recorded`, `settled`, `refunded`), `reference`, `recordedBy`, `idempotencyKey`.
15. **auditLogs**: `businessId`, `branchId`, `actorId`, `action`, `entityType`, `entityId`, `before`, `after`, `reason`, `createdAt`.

---

## 4. State Machines

### 4.1 Order Lifecycle
`Draft` $\rightarrow$ `Placed` $\rightarrow$ `Preparing` $\rightarrow$ `Ready` $\rightarrow$ `Served` $\rightarrow$ `Closed`  
*Cancellation allowed from `Draft` and `Placed` (requires permission after `Placed`).*

### 4.2 KOT Ticket Lifecycle
`New` $\rightarrow$ `Accepted` $\rightarrow$ `Preparing` $\rightarrow$ `Ready` $\rightarrow$ `Served`  
*Setting ticket to `Ready` auto-evaluates order status and notifies waiter.*

### 4.3 Payment Lifecycle
`Pending` $\rightarrow$ `Recorded` $\rightarrow$ `Settled`  
*Exceptions: `Failed`, `Cancelled`, `Partially Paid`, `Refunded`.*

---

## 5. Security & Tenant Scoping
- **Token Strategy**:
  - Web: `httpOnly`, `Secure`, `SameSite=Lax` cookies.
  - Mobile: Bearer token in encrypted storage (`expo-secure-store`).
- **Token Claims**: Short-lived access token with `userId`, `businessId`, `activeBranchId`, `role`, `permissions[]`.
- **Tenant Scope Enforcement**:
  Every service queries using verified token scope:
  ```ts
  const items = await MenuItem.find({ businessId: scope.businessId, branchId: scope.branchId });
  ```
  Client-supplied IDs in request bodies cannot override token context.

---

## 6. Realtime Event Contract (Socket.IO)

### Room Naming Pattern
- Branch floor updates: `business:{businessId}:branch:{branchId}:floor`
- Kitchen display updates: `business:{businessId}:branch:{branchId}:kitchen`
- Waiter alerts: `business:{businessId}:branch:{branchId}:waiters`
- Personal user alerts: `user:{userId}`

### Core Events
- `order.created` $\rightarrow$ Emitted when an order is placed (kitchen & waiters).
- `order.updated` $\rightarrow$ Emitted when order status or items mutate.
- `kitchen.ticket.created` $\rightarrow$ Emitted to kitchen station room.
- `kitchen.ticket.status_changed` $\rightarrow$ Emitted to kitchen & waiter rooms.
- `table.status_changed` $\rightarrow$ Emitted to floor room.

---

## 7. Error Handling & Standard Responses

### Success Envelope
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Human readable explanation",
    "details": []
  }
}
```
Standard error codes: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `VALIDATION_ERROR`, `INTERNAL_ERROR`.
