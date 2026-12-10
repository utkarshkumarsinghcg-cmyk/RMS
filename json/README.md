# RMS API Endpoint JSON Reference & Collection

All endpoints exposed by `@rms/api` (`http://localhost:5000`, proxied at `http://localhost:3000/api/v1/*` on Web).

## Files in this folder
- `rms-e2e-tests.postman_collection.json` — **Automated End-to-End Postman Collection** (34 chained requests with pre-request variables, response ID extraction & `pm.test` assertions used by [postman-api-tests.yml](file:///c:/Users/utkarsh%20kumar%20singh/OneDrive/Desktop/NativeAssigment/.github/workflows/postman-api-tests.yml)).
- `rms-postman-collection.json` — Full **Postman v2.1 Collection** containing all 94 endpoints grouped across all 8 domains.
- `index.json` — Complete endpoint inventory (`method`, `path`, `auth`, `permission`, `moduleFile`).
- `01-health-and-auth.json` — Health checks, registration, login, token refresh, profile, branch switch, password reset, invite acceptance.
- `02-business-and-branches.json` — Restaurant profile, branding, modules, feature toggles, custom kitchen stations, branches CRUD.
- `03-staff-and-attendance.json` — Staff roster, invite/direct creation, role updates, suspension, attendance check-in/logs.
- `04-menu-and-modifiers.json` — Categories, menu items, 86 stock toggles, ordering view, modifier groups CRUD.
- `05-tables-orders-and-kds.json` — Dining floor tables, POS/waiter order lifecycle, KDS station tickets.
- `06-billing-reports-and-audit.json` — Order checkout, invoices, split payments, idempotent refunds, sales reports, dashboard KPIs, audit logs.
- `07-hotel-pms.json` — Room types, rooms, guests, room availability, reservations lifecycle, housekeeping tasks, room folio.
- `08-public-qr-dining.json` — Unauthenticated tenant-scoped QR table menu, dine-in self-order, live tracking, waiter service calls.
