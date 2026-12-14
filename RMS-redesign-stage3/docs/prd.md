# RMS – Product Requirements Document (PRD)

**Product**: RMS – Restaurant · Hotel · Café Management System  
**Version**: 1.0 (Baseline)  
**Status**: Approved Source of Truth  

---

## 1. Purpose and Overview
RMS is a unified, multi-tenant platform for managing restaurant, hotel, and café operations. A business account can enable one or more modules, manage multiple branches, configure staff roles with granular permissions, and control everything from a single web dashboard. Floor staff operate with an Android-first mobile app, and the kitchen uses an interactive live display (KDS). All clients interact with one backend API, one realtime event system, and one central database.

## 2. Goals and Non-Goals

### Goals
- **G1**: Deliver a reliable end-to-end restaurant workflow: Waiter mobile order $\rightarrow$ Kitchen KDS ticket $\rightarrow$ Cashier checkout & payment $\rightarrow$ Owner sales reporting.
- **G2**: Multi-tenant foundation (`businessId` $\rightarrow$ `branchId` $\rightarrow$ RBAC membership) shared seamlessly across Restaurant, Hotel, and Café modules.
- **G3**: Fast, task-oriented staff UIs with 48dp touch targets and clear offline/error states.
- **G4**: Strict financial and stock integrity: money in integer paise, server-authoritative totals, append-only transaction history.
- **G5**: Production/demo-ready deployment with reproducible setup instructions.

### Non-Goals (Release 1)
- Hotel reservations and room management (scheduled for Release 2).
- Café quick-counter POS and inventory stock movements (scheduled for Release 3).
- Online customer booking/ordering portal or public guest apps.
- Payment gateway webhooks (manual cash/card/UPI recording first).
- Third-party OTA or accounting integrations.

---

## 3. Users and Personas
1. **Business Owner (Web)**: Configures business profile, branches, tax settings, staff invites, and views multi-branch sales reports.
2. **Branch Manager (Web/Mobile)**: Manages daily floor shifts, table availability, approves voids and manager discounts, views branch reports.
3. **Cashier (Web)**: Generates invoices, applies allowed discounts, records manual split/partial payments, processes manager-approved refunds.
4. **Waiter (Mobile)**: Selects table, browses menu, configures items with modifiers, submits orders to kitchen, tracks status live.
5. **Chef / Kitchen Staff (Kitchen Display)**: Views incoming KOT tickets in realtime, updates ticket status (`accept` $\rightarrow$ `preparing` $\rightarrow$ `ready`), recalls tickets.
6. **Receptionist (Web/Mobile - R2)**: Handles hotel bookings, check-in/out, folios, and restaurant charge-to-room.
7. **Housekeeping (Mobile - R2)**: Tracks assigned room cleaning tasks and updates room status.
8. **Inventory Staff (Web/Mobile - R3)**: Manages purchase orders, receives stock, logs wastage adjustments.
9. **Platform Admin (Web)**: Platform-level business management and support auditing.

---

## 4. Release Plan
- **R1 (MVP)**: Auth, Multi-tenant Business & Branch Setup, RBAC, Menu, Tables & Floor View, POS Orders, KOT Generation, Kitchen Display, Invoicing & Manual Payments, Waiter Mobile, Daily Sales Reports.
- **R2**: Hotel Room Types & Rooms, Reservation Calendar & Availability, Guest Profiles, Check-in/out, Folio Settlement, Housekeeping Tasks, Charge-to-Room.
- **R3**: Café Quick POS, Recipes & Ingredient Mapping, Stock Ledger & Movement, Suppliers, Purchase Orders, Goods Receipt.

---

## 5. Functional Requirements (Release 1)

### 5.1 Identity, Business, and Access
- `FR-AUTH-01`: Register, invite acceptance, login, logout, refresh token, password reset.
- `FR-AUTH-02`: Multi-tenancy: users belong to multiple businesses with distinct branch-level roles.
- `FR-AUTH-03`: Business profile setup (name, currency, timezone, tax settings, enabled modules).
- `FR-AUTH-04`: Branch setup with address, phone, and operating hours.
- `FR-AUTH-05`: Staff invitation and role assignment.
- `FR-AUTH-06`: Granular RBAC permissions (e.g., `orders.create`, `payments.refund`).
- `FR-AUTH-07`: Branch switcher restricted to authorized branches.
- `FR-AUTH-08`: First-run setup checklist for owners.

### 5.2 Menu and Tables
- `FR-MENU-01`: Categories and menu items CRUD (name, price in paise, tax category, image URL, availability).
- `FR-MENU-02`: Modifier groups and options (single/multi-select, extra price).
- `FR-MENU-03`: Unavailable items automatically rejected from order creation.
- `FR-TBL-01`: Tables CRUD per branch, floor layout, and occupancy state (`free`, `occupied`, `bill_requested`).
- `FR-TBL-02`: Realtime table status updates broadcasted to branch clients.

### 5.3 Orders and Kitchen
- `FR-ORD-01`: Create dine-in, takeaway, and delivery orders with line modifiers and kitchen notes.
- `FR-ORD-02`: Server-authoritative pricing (subtotal, tax, service charge, discounts, total).
- `FR-ORD-03`: Order lifecycle: `Draft` $\rightarrow$ `Placed` $\rightarrow$ `Preparing` $\rightarrow$ `Ready` $\rightarrow$ `Served` $\rightarrow$ `Closed`.
- `FR-ORD-04`: Immutable snapshots of item name, price, tax, and modifiers on order creation.
- `FR-ORD-05`: Paginated order list with search, status filters, and detail timeline.
- `FR-KOT-01`: Placing an order automatically generates KOT tickets.
- `FR-KDS-01`: Kitchen display shows incoming and active tickets in realtime with elapsed timers.
- `FR-KDS-02`: Chef status actions: `Accept` $\rightarrow$ `Preparing` $\rightarrow$ `Ready` (updates parent order and notifies waiter).
- `FR-KDS-03`: Completed ticket history and recall capability.
- `FR-KDS-04`: Kitchen privacy: KDS must never expose customer phone numbers or billing data.

### 5.4 Billing and Payments
- `FR-BILL-01`: Checkout order into an invoice with immutable line snapshots.
- `FR-BILL-02`: Record manual payments (Cash, Card, UPI) with split and partial payment support.
- `FR-BILL-03`: Payment lifecycle: `pending`, `recorded`, `settled`, `failed`, `cancelled`, `partially_paid`, `refunded`.
- `FR-BILL-04`: Manager approval and audit reason required for voids and discounts above limit.
- `FR-BILL-05`: Settled invoices are immutable; adjustments and refunds create explicit counter-entries.
- `FR-BILL-06`: Refund audit trail referencing original payment.

### 5.5 Mobile Waiter Experience
- `FR-MOB-01`: Mobile login, branch selection, and task dashboard.
- `FR-MOB-02`: Table floor view with occupancy states and active orders.
- `FR-MOB-03`: Fast item catalog browsing, modifier selection, order review, and send to kitchen.
- `FR-MOB-04`: Live order status change alerts (KOT ready notification).
- `FR-MOB-05`: Bill preview and past order history.
- `FR-MOB-06`: Offline resilience and idempotent retry on network drop.

### 5.6 Reports and Audit
- `FR-REP-01`: Branch sales reports by date range (gross sales, discounts, taxes, payment breakdown).
- `FR-REP-02`: Realtime dashboard KPIs: active orders, revenue, open tables.
- `FR-AUD-01`: Structured audit logs for discounts, voids, refunds, role edits, and price overrides.

---

## 6. MVP Acceptance Criteria (US-1 to US-7)
- **US-1**: Waiter creates an order on mobile $\rightarrow$ order saved, server totals calculated, KOT created, order appears on web list.
- **US-2**: Chef views new ticket on KDS without manual refresh.
- **US-3**: Chef updates ticket to `ready` $\rightarrow$ waiter receives live notification on mobile and web.
- **US-4**: Cashier checks out order $\rightarrow$ invoice created, manual payment settled, order closed.
- **US-5**: Business owner opens sales report $\rightarrow$ settled order reflected with exact paise totals.
- **US-6**: Tenant isolation: Business A user cannot read or write Business B records (automated tests).
- **US-7**: Developer setup: Monorepo boots cleanly and tests pass using documented README steps.
