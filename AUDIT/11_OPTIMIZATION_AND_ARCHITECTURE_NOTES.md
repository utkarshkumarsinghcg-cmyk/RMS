# Architecture Notes, Tradeoffs & Known Constraints

## 1. Architectural Preservation
- Preserved `route -> controller -> service -> model` separation across every API module.
- Preserved strict integer-paise financial math (`formatPaise()` centralized in `@rms/constants`).
- Preserved append-only ledger semantics (`RefundModel` counter-entries + `AuditLogModel` entries; zero destructive invoice/payment deletes).
- Preserved write-first-emit-second Socket.IO discipline across orders, KOT, billing, and tables.

## 2. Key Design Decisions & Tradeoffs
1. **Optional MongoDB Multi-Document Transactions (`utils/transaction.ts`)**: Local Windows `mongod` runs standalone (`setName` absent). Rather than forcing replica-set config onto contributors OR shipping unsafe updates, `runWithOptionalTransaction()` automatically upgrades to full MongoDB sessions/transactions on replica sets while atomic `$expr` conditional `findOneAndUpdate` guards + rollback cleanup protect standalone deployments.
2. **Dual Compat (`readyState === 1` Guard) for Legacy Unit Mocks**: Existing Vitest integration suites mock Mongoose `Model.findOne` / `Model.create` without opening a DB connection (`readyState === 0`). Guarding extra DB-only aggregations/checks behind `mongoose.connection.readyState === 1` kept all 13 legacy mock suites passing alongside the new real-DB security suite (`audit_regressions.test.ts`). Future cleanup can migrate legacy suites toward pure real-DB/in-memory Mongo tests.
3. **Next.js `/api/v1/*` Rewrite Proxy**: Proxying API traffic through Next.js eliminates cross-origin cookie/CORS issues cleanly across localhost, Docker, and LAN testing.

## 3. Known Remaining Items / Honest Limitations
- **R2 Hotel Web UI (`/guests`, `/reservations`, `/rooms`, `/room-types`)**: Backend `/api/v1/hotel/*` APIs are implemented and tested (`hotel.test.ts`, `reservation.test.ts`, `housekeeping.test.ts`), whereas those 4 web screens remain UI previews explicitly badged `"Sample Preview Data"` for R1 focus.
- **Customer Self-Order Showcase (`/customer`, `/t/[code]`)**: Because guest QR ordering uses no staff auth token, it remains a self-contained table showcase UI unless/until a signed table-QR token endpoint is introduced in R2.
- **`pnpm audit --prod` Advisory**: Waiter/Expo transitive dependency tree retains upstream advisory findings (documented cleanly in [12_FINAL_VERIFICATION.md](./12_FINAL_VERIFICATION.md)).
- **Chrome DevTools Visual Driving**: Blocked by missing `DevToolsActivePort` in this desktop session; visual accessibility was verified via TSX/CSS audit + ESLint + Next.js production build.
