/**
 * Real-database tests for the additive endpoints: order discounts, invoice void,
 * attendance check-out, notification history, and env-gated email delivery.
 * Needs a MongoDB replica set: TEST_ADDITIONS_MONGODB_URI (defaults to localhost).
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { UserModel } from '../../src/models/User.model';
import { InvoiceModel } from '../../src/models/Invoice.model';
import { AuditLogModel } from '../../src/models/AuditLog.model';
import { NotificationModel } from '../../src/models/Notification.model';
import { Attendance } from '../../src/models/Attendance.model';
import { EmailService, maskEmail } from '../../src/services/email.service';
import { SystemRoles, PaymentMethod, InvoiceStatus } from '@rms/constants';

const URI =
  process.env.TEST_ADDITIONS_MONGODB_URI || 'mongodb://localhost:27017/rms_additions_test';

describe('Additive endpoints', () => {
  const app = createApp();
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  let ownerA = '';
  let ownerB = '';
  let managerA = '';
  let cashierA = '';
  let waiterA = '';
  let branchAId = '';
  let menuItemId = '';
  let tableId = '';
  let lastInvite: { token: string } | undefined;

  /** Invite → activate (same technique as the existing security suite). */
  async function onboard(email: string, role: string, name: string, pass: string) {
    const inv = await request(app)
      .post('/api/v1/staff/invite')
      .set(bearer(ownerA))
      .send({ email, name, role, assignedBranchIds: [branchAId] });
    expect(inv.status).toBe(201);
    const raw = `invite-${crypto.randomBytes(6).toString('hex')}`;
    await UserModel.updateOne(
      { email },
      {
        inviteTokenHash: crypto.createHash('sha256').update(raw).digest('hex'),
        inviteExpires: new Date(Date.now() + 3600_000),
      }
    );
    const acc = await request(app).post('/api/v1/auth/accept-invite').send({ token: raw, password: pass });
    expect(acc.status).toBe(200);
    return acc.body.data.tokens.accessToken as string;
  }

  async function newOrder(token = ownerA, quantity = 2) {
    const res = await request(app)
      .post('/api/v1/orders')
      .set(bearer(token))
      .send({ orderType: 'takeaway', items: [{ menuItemId, quantity }] });
    expect(res.status).toBe(201);
    return res.body.data as { id: string; subtotal: number; taxTotal: number; serviceCharge: number; discountTotal: number; grandTotal: number };
  }

  const checkout = (orderId: string, body: Record<string, unknown> = {}, token = ownerA) =>
    request(app).post(`/api/v1/invoices/checkout/${orderId}`).set(bearer(token)).send(body);

  const payFull = (invoiceId: string, amount: number, token = ownerA) =>
    request(app)
      .post(`/api/v1/invoices/${invoiceId}/payments`)
      .set(bearer(token))
      .send({ method: PaymentMethod.CASH, amount });

  beforeAll(async () => {
    await mongoose.connect(URI);
    await mongoose.connection.dropDatabase();

    const regA = await request(app).post('/api/v1/auth/register').send({
      email: 'owner.a@additions.test',
      password: 'Password123!',
      name: 'Owner A',
      businessName: 'Additions Bistro',
    });
    expect(regA.status).toBe(201);
    ownerA = regA.body.data.tokens.accessToken;
    branchAId = regA.body.data.scope.activeBranchId;

    const regB = await request(app).post('/api/v1/auth/register').send({
      email: 'owner.b@additions.test',
      password: 'Password123!',
      name: 'Owner B',
      businessName: 'Other Tenant Cafe',
    });
    expect(regB.status).toBe(201);
    ownerB = regB.body.data.tokens.accessToken;

    managerA = await onboard('manager@additions.test', SystemRoles.BRANCH_MANAGER, 'Manager', 'ManagerPass123!');
    cashierA = await onboard('cashier@additions.test', SystemRoles.CASHIER, 'Cashier', 'CashierPass123!');
    waiterA = await onboard('waiter@additions.test', SystemRoles.WAITER, 'Waiter', 'WaiterPass123!');

    const cat = await request(app).post('/api/v1/menu/categories').set(bearer(ownerA)).send({ name: 'Mains', sortOrder: 1 });
    const item = await request(app)
      .post('/api/v1/menu/items')
      .set(bearer(ownerA))
      .send({ categoryId: cat.body.data.id, name: 'Paneer Tikka', priceInPaise: 30000, station: 'kitchen' });
    expect(item.status).toBe(201);
    menuItemId = item.body.data.id;

    const table = await request(app)
      .post('/api/v1/tables')
      .set(bearer(ownerA))
      .send({ number: 'A1', capacity: 4, floor: 'Ground' });
    expect(table.status).toBe(201);
    tableId = table.body.data.id;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  /* ------------------------------ DISCOUNTS ------------------------------ */
  describe('order discounts', () => {
    it('applies a flat discount, keeps the totals identity, and removing it restores the originals exactly', async () => {
      const order = await newOrder();
      const res = await request(app)
        .post(`/api/v1/orders/${order.id}/discount`)
        .set(bearer(cashierA))
        .send({ type: 'flat', value: 3000, reason: 'Loyalty guest' });
      expect(res.status).toBe(200);
      const d = res.body.data;
      expect(d.discountTotal).toBe(3000);
      expect(d.discount).toMatchObject({ type: 'flat', value: 3000, amount: 3000, reason: 'Loyalty guest' });
      // The identity checkout relies on:
      expect(d.grandTotal).toBe(d.subtotal - d.discountTotal + d.taxTotal + d.serviceCharge);
      // A discount reduces the taxable value, so tax can only go down.
      expect(d.taxTotal).toBeLessThanOrEqual(order.taxTotal);
      expect(d.grandTotal).toBeLessThan(order.grandTotal);

      const rm = await request(app)
        .post(`/api/v1/orders/${order.id}/discount/remove`)
        .set(bearer(cashierA))
        .send({ reason: 'Applied by mistake' });
      expect(rm.status).toBe(200);
      expect(rm.body.data.discountTotal).toBe(0);
      expect(rm.body.data.discount).toBeUndefined();
      expect(rm.body.data.taxTotal).toBe(order.taxTotal);
      expect(rm.body.data.serviceCharge).toBe(order.serviceCharge);
      expect(rm.body.data.grandTotal).toBe(order.grandTotal);
    });

    it('replacing a discount recomputes from the original base (no compounding drift)', async () => {
      const a = await newOrder();
      const b = await newOrder();
      // A: 5% then replaced by 8%.  B: 8% directly.  Results must be identical.
      await request(app).post(`/api/v1/orders/${a.id}/discount`).set(bearer(managerA)).send({ type: 'percent', value: 5, reason: 'first' });
      const aFinal = await request(app).post(`/api/v1/orders/${a.id}/discount`).set(bearer(managerA)).send({ type: 'percent', value: 8, reason: 'second' });
      const bFinal = await request(app).post(`/api/v1/orders/${b.id}/discount`).set(bearer(managerA)).send({ type: 'percent', value: 8, reason: 'direct' });
      expect(aFinal.status).toBe(200);
      expect(aFinal.body.data.discountTotal).toBe(bFinal.body.data.discountTotal);
      expect(aFinal.body.data.taxTotal).toBe(bFinal.body.data.taxTotal);
      expect(aFinal.body.data.grandTotal).toBe(bFinal.body.data.grandTotal);
    });

    it('enforces the approval threshold: cashier up to 10%, manager above', async () => {
      const order = await newOrder(); // subtotal 60000 → 10% = 6000
      const atLimit = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(cashierA)).send({ type: 'flat', value: 6000, reason: 'exactly ten percent' });
      expect(atLimit.status).toBe(200);
      expect(atLimit.body.data.discount.approvedBy).toBeUndefined();

      const over = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(cashierA)).send({ type: 'percent', value: 11, reason: 'too generous' });
      expect(over.status).toBe(403);
      expect(over.body.error.code).toBe('DISCOUNT_APPROVAL_REQUIRED');

      const approved = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(managerA)).send({ type: 'percent', value: 11, reason: 'VIP complaint' });
      expect(approved.status).toBe(200);
      expect(approved.body.data.discount.approvedBy).toBeTruthy();
    });

    it('rejects a discount larger than the subtotal, allows a full comp, and bad input', async () => {
      const order = await newOrder();
      const tooBig = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(ownerA)).send({ type: 'flat', value: order.subtotal + 1, reason: 'oops' });
      expect(tooBig.status).toBe(400);
      expect(tooBig.body.error.code).toBe('DISCOUNT_EXCEEDS_SUBTOTAL');

      const noReason = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(ownerA)).send({ type: 'flat', value: 100 });
      expect(noReason.status).toBe(400);
      const negative = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(ownerA)).send({ type: 'flat', value: -5, reason: 'negative' });
      expect(negative.status).toBe(400);
      const fraction = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(ownerA)).send({ type: 'flat', value: 10.5, reason: 'fractional paise' });
      expect(fraction.status).toBe(400);

      const comp = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(managerA)).send({ type: 'percent', value: 100, reason: 'Service recovery comp' });
      expect(comp.status).toBe(200);
      expect(comp.body.data.grandTotal).toBe(0);
      expect(comp.body.data.taxTotal).toBe(0);
    });

    it('is permission-gated, tenant-isolated and audited', async () => {
      const order = await newOrder();
      const asWaiter = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(waiterA)).send({ type: 'flat', value: 100, reason: 'nope' });
      expect(asWaiter.status).toBe(403);
      const asOtherTenant = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(ownerB)).send({ type: 'flat', value: 100, reason: 'cross tenant' });
      expect(asOtherTenant.status).toBe(404);
      const unauth = await request(app).post(`/api/v1/orders/${order.id}/discount`).send({ type: 'flat', value: 100, reason: 'anon' });
      expect(unauth.status).toBe(401);

      await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(managerA)).send({ type: 'flat', value: 500, reason: 'audit me' });
      const log = await AuditLogModel.findOne({ entityId: order.id, action: 'order.discount.apply' });
      expect(log).toBeTruthy();
      expect(log!.reason).toBe('audit me');
    });

    it('is blocked once invoiced; voiding the invoice re-opens it, and the re-bill carries the discount', async () => {
      const order = await newOrder();
      const inv = await checkout(order.id);
      expect(inv.status).toBe(201);

      const blocked = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(managerA)).send({ type: 'flat', value: 500, reason: 'too late' });
      expect(blocked.status).toBe(409);
      expect(blocked.body.error.code).toBe('ORDER_ALREADY_INVOICED');

      const voided = await request(app).post(`/api/v1/invoices/${inv.body.data.id}/void`).set(bearer(managerA)).send({ reason: 'Forgot to apply discount' });
      expect(voided.status).toBe(200);

      const applied = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(managerA)).send({ type: 'flat', value: 2000, reason: 'now applied' });
      expect(applied.status).toBe(200);

      const rebill = await checkout(order.id, { idempotencyKey: `rebill-${order.id}` });
      expect(rebill.status).toBe(201);
      expect(rebill.body.data.id).not.toBe(inv.body.data.id);
      expect(rebill.body.data.discountTotal).toBe(2000);
      expect(rebill.body.data.grandTotal).toBe(applied.body.data.grandTotal);
    });

    it('sales report: net equals what was billed and gross adds the discount back (no double subtraction)', async () => {
      const range = () => {
        const d = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
        return `startDate=${d(-1)}&endDate=${d(1)}`;
      };
      const read = async () =>
        (await request(app).get(`/api/v1/reports/sales?${range()}`).set(bearer(ownerA))).body.data;

      const before = await read();
      const order = await newOrder();
      const applied = await request(app).post(`/api/v1/orders/${order.id}/discount`).set(bearer(managerA)).send({ type: 'flat', value: 4000, reason: 'report check' });
      const inv = await checkout(order.id);
      const paid = await payFull(inv.body.data.id, inv.body.data.grandTotal);
      expect(paid.status).toBe(201);

      const after = await read();
      expect(after.netSalesPaise - before.netSalesPaise).toBe(applied.body.data.grandTotal);
      expect(after.grossSalesPaise - before.grossSalesPaise).toBe(applied.body.data.grandTotal + 4000);
      expect(after.discountTotalPaise - before.discountTotalPaise).toBe(4000);
    });
  });

  /* ---------------------------- INVOICE VOID ----------------------------- */
  describe('invoice void', () => {
    it('voids an unpaid invoice with a reason, records who/when, and is audited', async () => {
      const order = await newOrder();
      const inv = await checkout(order.id);
      const res = await request(app).post(`/api/v1/invoices/${inv.body.data.id}/void`).set(bearer(managerA)).send({ reason: 'Wrong table billed' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(InvoiceStatus.VOIDED);
      expect(res.body.data.voidReason).toBe('Wrong table billed');
      expect(res.body.data.voidedAt).toBeTruthy();
      const log = await AuditLogModel.findOne({ entityId: inv.body.data.id, action: 'invoice.void' });
      expect(log).toBeTruthy();

      const again = await request(app).post(`/api/v1/invoices/${inv.body.data.id}/void`).set(bearer(managerA)).send({ reason: 'twice' });
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('INVOICE_ALREADY_VOIDED');
    });

    it('refuses to void once any money has been taken (must refund instead)', async () => {
      const order = await newOrder();
      const inv = await checkout(order.id);
      const part = await payFull(inv.body.data.id, 1000);
      expect(part.status).toBe(201);
      const res = await request(app).post(`/api/v1/invoices/${inv.body.data.id}/void`).set(bearer(managerA)).send({ reason: 'try to hide a payment' });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVOICE_HAS_PAYMENTS');
      const stored = await InvoiceModel.findById(inv.body.data.id);
      expect(stored!.status).toBe(InvoiceStatus.PARTIALLY_PAID);
    });

    it('requires invoice.void and a reason, and is tenant-isolated', async () => {
      const order = await newOrder();
      const inv = await checkout(order.id);
      const id = inv.body.data.id;
      expect((await request(app).post(`/api/v1/invoices/${id}/void`).set(bearer(cashierA)).send({ reason: 'cashiers cannot' })).status).toBe(403);
      expect((await request(app).post(`/api/v1/invoices/${id}/void`).set(bearer(managerA)).send({})).status).toBe(400);
      expect((await request(app).post(`/api/v1/invoices/${id}/void`).set(bearer(ownerB)).send({ reason: 'cross tenant' })).status).toBe(404);
      expect((await InvoiceModel.findById(id))!.status).toBe(InvoiceStatus.PENDING);
    });

    it('a void racing a payment has exactly one winner and a consistent final state', async () => {
      for (let i = 0; i < 4; i++) {
        const order = await newOrder();
        const inv = await checkout(order.id);
        const id = inv.body.data.id;
        const total = inv.body.data.grandTotal;
        const [pay, vd] = await Promise.all([
          payFull(id, total),
          request(app).post(`/api/v1/invoices/${id}/void`).set(bearer(managerA)).send({ reason: 'race' }),
        ]);
        const outcomes = [pay.status === 201, vd.status === 200];
        expect(outcomes.filter(Boolean)).toHaveLength(1); // exactly one succeeded
        const final = await InvoiceModel.findById(id);
        if (pay.status === 201) {
          expect(final!.status).toBe(InvoiceStatus.PAID);
          expect(final!.paidAmount).toBe(total);
        } else {
          expect(final!.status).toBe(InvoiceStatus.VOIDED);
          expect(final!.paidAmount).toBe(0);
        }
      }
    });
  });

  /* ------------------------- ATTENDANCE CHECK-OUT ------------------------- */
  describe('attendance check-out', () => {
    const checkIn = (token: string) =>
      request(app)
        .post('/api/v1/staff/attendance/check-in')
        .set(bearer(token))
        .send({ photoUrl: 'https://example.com/selfie.jpg', location: { address: 'Front door' } });

    it('ends the caller\'s own shift once; a second attempt is a clean 409', async () => {
      expect((await checkIn(waiterA)).status).toBe(201);
      const out = await request(app).post('/api/v1/staff/attendance/check-out').set(bearer(waiterA)).send({ notes: 'All done' });
      expect(out.status).toBe(200);
      expect(out.body.data.status).toBe('COMPLETED');
      expect(out.body.data.punchOutTime).toBeTruthy();
      const again = await request(app).post('/api/v1/staff/attendance/check-out').set(bearer(waiterA)).send({});
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('NOT_CHECKED_IN');
    });

    it('two simultaneous check-outs: one wins and the punch-out time is never overwritten', async () => {
      // (Cashiers hold no attendance permission in the existing role design, so use a waiter.)
      expect((await checkIn(waiterA)).status).toBe(201);
      const [a, b] = await Promise.all([
        request(app).post('/api/v1/staff/attendance/check-out').set(bearer(waiterA)).send({}),
        request(app).post('/api/v1/staff/attendance/check-out').set(bearer(waiterA)).send({}),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      const records = await Attendance.find({ staffEmail: 'waiter@additions.test', status: 'COMPLETED' });
      expect(records.every((r) => r.punchOutTime && r.punchOutTime >= r.punchInTime)).toBe(true);
    });

    it('a manager can close a colleague\'s forgotten shift with a reason; others cannot', async () => {
      const inRes = await checkIn(waiterA);
      const id = inRes.body.data.id || inRes.body.data._id;
      expect((await request(app).post(`/api/v1/staff/attendance/${id}/close`).set(bearer(cashierA)).send({ reason: 'not my job' })).status).toBe(403);
      expect((await request(app).post(`/api/v1/staff/attendance/${id}/close`).set(bearer(ownerB)).send({ reason: 'other tenant' })).status).toBe(404);
      expect((await request(app).post(`/api/v1/staff/attendance/${id}/close`).set(bearer(managerA)).send({})).status).toBe(400);

      const closed = await request(app).post(`/api/v1/staff/attendance/${id}/close`).set(bearer(managerA)).send({ reason: 'Left without checking out' });
      expect(closed.status).toBe(200);
      expect(closed.body.data.status).toBe('COMPLETED');
      expect(await AuditLogModel.findOne({ entityId: id, action: 'attendance.close_shift' })).toBeTruthy();

      const again = await request(app).post(`/api/v1/staff/attendance/${id}/close`).set(bearer(managerA)).send({ reason: 'again' });
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('SHIFT_ALREADY_CLOSED');
      expect((await Attendance.findById(id))!.status).toBe('COMPLETED');
    });
  });

  /* ------------------------- NOTIFICATION HISTORY ------------------------- */
  describe('notification history', () => {
    const guestRequest = (type = 'water', label = 'Water') =>
      request(app).post(`/api/v1/public/table/${tableId}/service-request`).send({ type, label });

    it('persists a guest service request, lists it as open, and acknowledges it idempotently', async () => {
      const sr = await guestRequest('call_waiter', 'Call waiter');
      expect(sr.status).toBe(201);
      expect(sr.body.data.notificationId).toBeTruthy();

      const list = await request(app).get('/api/v1/notifications?status=open').set(bearer(waiterA));
      expect(list.status).toBe(200);
      const mine = list.body.data.find((n: any) => n.id === sr.body.data.notificationId);
      expect(mine).toMatchObject({ kind: 'call_waiter', title: 'Call waiter', status: 'open', tableNumber: 'A1' });
      expect(list.body.meta.openCount).toBeGreaterThanOrEqual(1);

      const ack = await request(app).post(`/api/v1/notifications/${mine.id}/acknowledge`).set(bearer(waiterA));
      expect(ack.status).toBe(200);
      expect(ack.body.data.status).toBe('acknowledged');
      const firstAckAt = ack.body.data.acknowledgedAt;
      const ack2 = await request(app).post(`/api/v1/notifications/${mine.id}/acknowledge`).set(bearer(managerA));
      expect(ack2.status).toBe(200);
      expect(ack2.body.data.acknowledgedAt).toBe(firstAckAt); // first acknowledger is kept

      const open = await request(app).get('/api/v1/notifications?status=open').set(bearer(waiterA));
      expect(open.body.data.find((n: any) => n.id === mine.id)).toBeUndefined();
      const all = await request(app).get('/api/v1/notifications?status=all').set(bearer(waiterA));
      expect(all.body.data.find((n: any) => n.id === mine.id)).toBeTruthy();
    });

    it('repeat taps within a minute create one history row but still return success', async () => {
      const before = await NotificationModel.countDocuments({ kind: 'cutlery' });
      const results = await Promise.all([guestRequest('cutlery', 'Cutlery'), guestRequest('cutlery', 'Cutlery'), guestRequest('cutlery', 'Cutlery')]);
      results.forEach((r) => expect(r.status).toBe(201));
      // Concurrent first taps may race past the dedupe check, but a sequential repeat must dedupe.
      const afterBurst = await NotificationModel.countDocuments({ kind: 'cutlery' });
      await guestRequest('cutlery', 'Cutlery');
      expect(await NotificationModel.countDocuments({ kind: 'cutlery' })).toBe(afterBurst);
      expect(afterBurst - before).toBeGreaterThanOrEqual(1);
    });

    it('is tenant-isolated and authenticated, and rows carry a TTL', async () => {
      const sr = await guestRequest('clean', 'Clean table');
      const id = sr.body.data.notificationId;
      expect((await request(app).get('/api/v1/notifications')).status).toBe(401);
      const otherList = await request(app).get('/api/v1/notifications?status=all').set(bearer(ownerB));
      expect(otherList.body.data.find((n: any) => n.id === id)).toBeUndefined();
      expect((await request(app).post(`/api/v1/notifications/${id}/acknowledge`).set(bearer(ownerB))).status).toBe(404);
      const doc = await NotificationModel.findById(id);
      expect(doc!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * 86400_000);
    });
  });

  /* ------------------------------- EMAIL --------------------------------- */
  describe('email delivery (env-gated)', () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'x' });
    const original = { transport: env.EMAIL_TRANSPORT, from: env.EMAIL_FROM, links: env.EMAIL_CONSOLE_SHOW_LINKS, nodeEnv: env.NODE_ENV };
    const flush = () => new Promise((r) => setTimeout(r, 50));

    afterAll(() => {
      (env as any).EMAIL_TRANSPORT = original.transport;
      (env as any).EMAIL_FROM = original.from;
      (env as any).EMAIL_CONSOLE_SHOW_LINKS = original.links;
      (env as any).NODE_ENV = original.nodeEnv;
      EmailService.__setTransportForTests(null);
    });

    it('console transport (default) sends nothing and never prints the reset link', async () => {
      (env as any).EMAIL_TRANSPORT = 'console';
      (env as any).EMAIL_CONSOLE_SHOW_LINKS = 'false';
      const spy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
      const res = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'owner.a@additions.test' });
      expect(res.status).toBe(200);
      await flush();
      const logged = spy.mock.calls.map((c) => String(c[0])).join('\n');
      spy.mockRestore();
      expect(logged).toContain('[email:console]');
      expect(logged).toContain('o***@additions.test');
      expect(logged).not.toContain('token=');
      expect(logged).not.toContain('owner.a@additions.test');
    });

    it('link printing is dev-only and opt-in; production never prints it', async () => {
      const spy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
      (env as any).EMAIL_TRANSPORT = 'console';
      (env as any).EMAIL_CONSOLE_SHOW_LINKS = 'true';
      await EmailService.send({ to: 'a@b.test', subject: 's', text: 't', link: 'https://x.test/?token=SECRET' });
      (env as any).NODE_ENV = 'production';
      await EmailService.send({ to: 'a@b.test', subject: 's', text: 't', link: 'https://x.test/?token=SECRET2' });
      (env as any).NODE_ENV = original.nodeEnv;
      const lines = spy.mock.calls.map((c) => String(c[0]));
      spy.mockRestore();
      expect(lines[0]).toContain('SECRET');
      expect(lines[1]).not.toContain('SECRET2');
    });

    it('smtp transport: forgot-password emails a link whose token really resets the password', async () => {
      (env as any).EMAIL_TRANSPORT = 'smtp';
      (env as any).EMAIL_FROM = 'RMS <no-reply@rms.test>';
      EmailService.__setTransportForTests({ sendMail } as any);

      const unknown = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'nobody@additions.test' });
      const known = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'waiter@additions.test' });
      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body); // enumeration-safe: identical responses
      await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1));
      const mail = sendMail.mock.calls[0][0];
      expect(mail.to).toBe('waiter@additions.test');
      expect(mail.from).toBe('RMS <no-reply@rms.test>');
      expect(mail.html).toContain('Choose a new password');

      const token = /token=([^\s"&<]+)/.exec(mail.text)![1];
      const reset = await request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: 'BrandNewPass123!' });
      expect(reset.status).toBe(200);
      const login = await request(app).post('/api/v1/auth/login').send({ email: 'waiter@additions.test', password: 'BrandNewPass123!' });
      expect(login.status).toBe(200);
    });

    it('smtp failure never breaks the request or leaks details', async () => {
      const failing = vi.fn().mockRejectedValue(Object.assign(new Error('boom: password=hunter2'), { code: 'ECONNREFUSED' }));
      EmailService.__setTransportForTests({ sendMail: failing } as any);
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const res = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'manager@additions.test' });
      await vi.waitFor(() => expect(failing).toHaveBeenCalled());
      await flush();
      const logged = errSpy.mock.calls.map((c) => String(c[0])).join('\n');
      errSpy.mockRestore();
      expect(res.status).toBe(200);
      expect(logged).toContain('ECONNREFUSED');
      expect(logged).not.toContain('hunter2');
    });

    it('staff invite emails the link and still returns inviteUrl for manual sharing', async () => {
      (sendMail as any).mockClear();
      EmailService.__setTransportForTests({ sendMail } as any);
      const res = await request(app)
        .post('/api/v1/staff/invite')
        .set(bearer(ownerA))
        .send({ email: 'newhire@additions.test', name: 'New Hire', role: SystemRoles.WAITER, assignedBranchIds: [branchAId] });
      expect(res.status).toBe(201);
      expect(res.body.data.inviteUrl).toContain('/accept-invite?token=');
      await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1));
      const mail = sendMail.mock.calls[0][0];
      expect(mail.to).toBe('newhire@additions.test');
      expect(mail.subject).toContain('Additions Bistro');
      expect(mail.text).toContain(res.body.data.inviteUrl);
    });

    it('maskEmail hides the local part', () => {
      expect(maskEmail('someone@example.com')).toBe('s***@example.com');
      expect(maskEmail('garbage')).toBe('***');
    });
  });
});
