# API additions (December 2026)

All additive: no existing endpoint, schema or response field changed behaviour, except the two
items under **Changes to existing behaviour**. Every new endpoint is covered by
`apps/api/tests/integration/additions.test.ts` (real MongoDB replica set).

Money is integer paise. Errors use the standard envelope
`{ success:false, error:{ code, message, details? } }`.

## Order discounts

| Method & path | Permission | Body |
|---|---|---|
| `POST /api/v1/orders/:id/discount` | `orders.discount.apply` | `{ type:'percent', value:0-100 (max 2dp), reason }` or `{ type:'flat', value:int paise, reason }` |
| `POST /api/v1/orders/:id/discount/remove` | `orders.discount.apply` | `{ reason }` |

Returns the updated order. The order now carries `discount` (see `OrderDiscountDTO`) while one applies.

Rules
- The discount comes off the **subtotal**; tax and service charge are scaled by the same ratio
  (a discount lowers the taxable value). They are always recomputed from the stored pre-discount
  base, so replacing or removing a discount never drifts.
  `grandTotal = subtotal − discount + tax′ + serviceCharge′`.
- Above `DISCOUNT_APPROVAL_THRESHOLD_PERCENT` (default **10**) of the subtotal the caller also needs
  `orders.discount.approve` (branch manager / owner). Otherwise `403 DISCOUNT_APPROVAL_REQUIRED`.
  The approver is stored in `discount.approvedBy`.
- Only orders in `placed | preparing | ready | served` and **not yet invoiced**
  (`409 ORDER_ALREADY_INVOICED`). To change a discount after billing: void the invoice, adjust, re-bill.
- Errors: `400 DISCOUNT_EXCEEDS_SUBTOTAL`, `400 INVALID_DISCOUNT` (< 1 paise), `409 NO_DISCOUNT`,
  `409 ORDER_CONFLICT` (order changed concurrently; reload and retry), `409 INVALID_ORDER_STATE`.
- Audited as `order.discount.apply` / `order.discount.remove` with before/after and reason. If the
  audit row cannot be written the change is rolled back.

## Invoice void

`POST /api/v1/invoices/:id/void` — `invoice.void` (branch manager, owner). Body `{ reason }`.

- Only an **unpaid** invoice (`pending`, `paidAmount = 0`). Otherwise `409 INVOICE_HAS_PAYMENTS`
  (refund instead — settled invoices stay immutable) or `409 INVOICE_ALREADY_VOIDED`.
- The order becomes billable again. **Use a fresh `idempotencyKey` when re-billing**: checkout
  returns an existing invoice for a repeated key, voided or not.
- Invoices gain optional `voidedAt`, `voidedBy`, `voidReason`.
- A void racing a payment has exactly one winner (both are atomic compare-and-set on the invoice).
- Audited as `invoice.void`.

## Attendance check-out

| Method & path | Permission | Body |
|---|---|---|
| `POST /api/v1/staff/attendance/check-out` | `staff.attendance.manage` | `{ notes? }` — ends the caller's own open shift |
| `POST /api/v1/staff/attendance/:id/close` | `staff.attendance.manage` + `staff.view` | `{ reason }` — manager closes a colleague's forgotten shift |

`409 NOT_CHECKED_IN`, `409 SHIFT_ALREADY_CLOSED`, `404 ATTENDANCE_NOT_FOUND`, `403 FORBIDDEN_BRANCH`.
Atomic: a double tap cannot close a shift twice or overwrite the punch-out time. Manager close is audited.
Note: the cashier role holds no attendance permission (existing role design).

## Notification history

| Method & path | Permission | Notes |
|---|---|---|
| `GET /api/v1/notifications?status=open\|acknowledged\|all&limit=50` | `table.view` | `data: NotificationDTO[]`, `meta: { total, openCount }`, active branch only |
| `POST /api/v1/notifications/:id/acknowledge` | `table.status_update` | Idempotent; first acknowledger is kept |

- Guest service requests (`POST /public/table/:id/service-request`) are now stored **before** the
  socket emit. The existing payload is unchanged; it gains `notificationId`.
- Repeat taps for the same table + kind within 60 s reuse one open row (staff are still pinged).
- Rows expire after 7 days (TTL index).
- New socket event `notification.acknowledged` (room `floor`).

## Email (optional, env-gated)

`EMAIL_TRANSPORT=console` (default) sends nothing. It logs only a masked address and subject, and
**never** the reset token or link. `EMAIL_TRANSPORT=smtp` delivers via SMTP (`SMTP_HOST`, `EMAIL_FROM`
required; see `.env.example`). `EMAIL_CONSOLE_SHOW_LINKS=true` prints links to the console for local
development only and is ignored in production.

- Forgot-password now emails the reset link. The response is byte-identical for unknown accounts
  and delivery happens in the background (no enumeration through timing or content).
- Staff invite now also emails the link. `inviteUrl` is still returned for manual sharing.
- A delivery failure is logged by error code only and never fails the request.

## Changes to existing behaviour

1. **Sales report maths.** `grossSalesPaise` now adds the discount back
   (`Σ(grandTotal + discountTotal)`). Previously it was `Σ grandTotal`, then net subtracted the
   discount *again*, harmless while discounts were always 0 but wrong the moment they are real.
   `netSalesPaise` now equals the amount actually billed. One existing test fixture assumed the old
   reading and was corrected.
2. `OrderService.formatOrder` and `BillingService.formatInvoice` are now `public` (reused by the
   new services) and gain the optional fields above.

## Known pre-existing issue (not changed)

Two concurrent refunds with the **same idempotency key** can return `400 REFUND_EXCEEDS_PAYMENT`
to the second request instead of the first refund's result. No money is double-refunded (the cap
check fails closed) but the retrying client sees an error. Reproduced by
`audit_regressions.test.ts › BATCH-2` against MongoDB 8.3.7. Suggested fix (not applied): on
`REFUND_EXCEEDS_PAYMENT`, re-check the idempotency key and return the existing refund.
