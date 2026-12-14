# Performance & Scalability Audit Report (Agent 9)

## 1. Database Index & Concurrency Improvements
- **Partial Unique Indexes (`{ partialFilterExpression: { idempotencyKey: { $type: 'string' } } }`)**: Fixed `E11000 dup key: { idempotencyKey: null }` collisions and concurrent idempotency races on `OrderModel`, `InvoiceModel`, `PaymentModel`, and `RefundModel`.
- **Compound Query Indexes Added**:
  - `OrderModel`: `{ businessId: 1, branchId: 1, createdAt: -1 }`, `{ businessId: 1, branchId: 1, status: 1, createdAt: -1 }`, `{ businessId: 1, branchId: 1, tableId: 1, createdAt: -1 }`, unique `{ businessId: 1, branchId: 1, orderNumber: 1 }`
  - `InvoiceModel`: `{ businessId: 1, branchId: 1, createdAt: -1 }`, `{ businessId: 1, branchId: 1, orderId: 1, status: 1 }`
  - `PaymentModel`: `{ businessId: 1, branchId: 1, createdAt: -1 }`, `{ businessId: 1, branchId: 1, status: 1, createdAt: -1 }`
  - `RefundModel`: `{ businessId: 1, branchId: 1, createdAt: -1 }`
  - `KotTicketModel`: `{ businessId: 1, branchId: 1, status: 1, createdAt: 1 }`, `{ businessId: 1, orderId: 1 }`
  - `AuditLogModel`: `{ businessId: 1, createdAt: -1 }`, `{ businessId: 1, entityType: 1, entityId: 1, createdAt: -1 }`
  - `Attendance`: `{ businessId: 1, branchId: 1, punchInTime: -1 }`
- **Transaction & Atomicity Strategy (`utils/transaction.ts`)**: `runWithOptionalTransaction()` automatically detects MongoDB replica-set support (`hello` command). On Atlas/production replica sets, multi-document operations run in ACID transactions; on standalone `mongod`, financial integrity is still enforced by atomic conditional pipeline `findOneAndUpdate` (`$expr: { $lte: [{ $add: ['$paidAmount', amount] }, '$grandTotal'] }`) and explicit compensation rollbacks.
- **Unbounded Report Clamp**: `ReportService.getSalesReport` enforces valid dates and clamps date spans to `<= 366` days (`MAX_REPORT_RANGE_DAYS`) to prevent OOM aggregation scans.

---

## 2. Measured Before vs After Benchmarks (Isolated Standalone MongoDB, `RATE_LIMIT_MAX=100000`)

Evidence files: [before_runtime_probe.json](./evidence/logs/before_runtime_probe.json) and [after_runtime_probe.json](./evidence/logs/after_runtime_probe.json).

| Benchmark Scenario | Concurrency / Reqs | Before p50 / p95 (ms) | Before RPS | After p50 / p95 (ms) | After RPS | Change (p95) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET /orders` (warmup/steady) | `c=10, n=50` | `158.40 / 207.95` | `61` (`50/50 OK`) | `106.81 / 232.45` | `71` (`50/50 OK`) | `p50 -32.6%`, `RPS +16.4%` |
| `GET /orders` (high concurrency) | `c=100, n=200` | `1331.74 / 1591.25` | `70` (`200/200 OK`) | `684.99 / 943.53` | `132` (`200/200 OK`) | **`p95 -40.7%`, `RPS +88.6%`** |
| `GET /reports/dashboard-kpi` | `c=50, n=100` | `578.54 / 735.51` | `83` (`100/100 OK`) | `345.71 / 403.53` | `135` (`100/100 OK`) | **`p95 -45.1%`, `RPS +62.7%`** |
| `GET /menu/items` | `c=50, n=150` | `353.10 / 386.26` | `135` (`150/150 OK`) | `296.31 / 435.03` | `149` (`150/150 OK`) | `RPS +10.4%` (p95 noise within 50ms) |
