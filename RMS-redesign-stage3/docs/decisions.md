# Architecture Decisions Log (ADR)

| # | Decision | Context & Justification | Status |
| :--- | :--- | :--- | :--- |
| **D1** | **Multi-tenant from day one** | Retrofitting multi-tenancy later introduces major data corruption risks. Every schema contains `businessId` and where appropriate `branchId`. | Approved |
| **D2** | **Monorepo with pnpm workspaces** | Shares TypeScript interfaces, Zod validators, and constants directly between `apps/api`, `apps/web`, `apps/kitchen`, and `apps/mobile` without code duplication. | Approved |
| **D3** | **MongoDB with transactions for financial & status changes** | MongoDB document model naturally fits hierarchical menus, nested order snapshots, and event timelines. Critical operations use multi-document transactions. | Approved |
| **D4** | **Integer paise for all currency values** | Prevents IEEE 754 floating-point rounding errors (e.g. `0.1 + 0.2 !== 0.3`). 1 INR = 100 paise. Server recomputes all totals. | Approved |
| **D5** | **KDS as a protected web route / responsive app** | Kitchen tablets and monitors run standard browsers (Chromium/Android WebViews). Keeps deployment unified and lightweight. | Approved |
| **D6** | **Manual payments before gateway integration** | Establishes solid invoicing, ledger immutability, split payments, and audit logic before introducing third-party webhook complexity. | Approved |
| **D7** | **Persist first, emit realtime event second** | Realtime WebSockets are notifications, not persistent storage. State is committed to the database first, then broadcasted. Clients refetch on reconnect. | Approved |
| **D8** | **Idempotency keys on create endpoints** | Mobile network drops can lead to accidental double taps. Idempotency keys (`idempotencyKey` UUID) guarantee single execution. | Approved |
| **D9** | **Dual token strategy: Cookies for Web, Bearer for Mobile** | Web dashboard leverages `httpOnly` cookies against XSS; React Native mobile uses encrypted storage (`expo-secure-store`) with Bearer headers. | Approved |
| **D10** | **Granular permission keys over raw role names** | Services check specific keys (e.g. `orders.create`, `payments.refund`) rather than `role === 'waiter'`. Allows businesses to customize roles cleanly. | Approved |
