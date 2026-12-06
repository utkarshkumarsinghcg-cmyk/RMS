# Security

## Scope

This repository contains the RMS multi-tenant restaurant/hotel/cafe platform (API, web, mobile, shared packages). The audit in `AUDIT_REPORT.md` tracks known issues and remediation status.

## Reporting

- Do not open public issues for exploitable vulnerabilities.
- Report privately to the repository owner with: impact, affected file/endpoint, reproduction steps, and a minimal proof.
- Redact secrets, tokens, passwords, and customer PII from reports.

## Secrets and configuration

- Never commit `.env` files or real credentials. Use `.env.example` templates only.
- Production must provide strong, unique `JWT_SECRET` and `REFRESH_TOKEN_SECRET` values and an explicit `MONGODB_URI` / `ALLOWED_ORIGINS`.
- Rotate secrets immediately if exposure is suspected.

## Engineering controls (target state)

- Every request scoped by `businessId` and, where applicable, `branchId`.
- Granular permission checks on every protected route.
- Zod validation at every API boundary.
- Integer-paise money calculations; append-only financial records.
- Persist state before emitting realtime events.
- Idempotency keys for order/payment/refund creation.
- CI runs typecheck, lint, tests, and build.

## Known gaps

See `AUDIT_REPORT.md` for the current P0/P1 findings. Fixes are tracked phase-by-phase in `IMPROVEMENT_PROMPT.md`.
