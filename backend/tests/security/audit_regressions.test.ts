import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import { initSocketServer } from '../../src/realtime/socket';
import { UserModel } from '../../src/models/User.model';
import { OrderModel } from '../../src/models/Order.model';
import { InvoiceModel } from '../../src/models/Invoice.model';
import { PaymentModel } from '../../src/models/Payment.model';
import { RefundModel } from '../../src/models/Refund.model';
import { KotTicketModel } from '../../src/models/KotTicket.model';
import { SystemRoles, OrderStatus, KotStatus, PaymentMethod, InvoiceStatus } from '@rms/constants';

const TEST_MONGO_URI =
  process.env.TEST_AUDIT_MONGODB_URI || 'mongodb://localhost:27017/rms_audit_test_20261206';

describe('RMS Full Security, Tenancy, Ledger & Concurrency Regression Suite', () => {
  const app = createApp();
  let server: http.Server;
  let serverPort: number;

  let ownerAToken = '';
  let ownerARefresh = '';
  let businessAId = '';
  let branchAId = '';
  let branchA2Id = '';

  let ownerBToken = '';
  let businessBId = '';
  let branchBId = '';

  let waiterAToken = '';
  let managerAToken = '';
  let managerAMembershipId = '';
  let waiterAMembershipId = '';

  let categoryAId = '';
  let modGroupAId = '';
  let modOptionLargeId = '';
  let menuItemAId = '';
  let tableAId = '';

  let modGroupBId = '';

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await Promise.all([
      OrderModel.syncIndexes(),
      InvoiceModel.syncIndexes(),
      PaymentModel.syncIndexes(),
      RefundModel.syncIndexes(),
    ]);

    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const addr = server.address();
        if (typeof addr === 'object' && addr) serverPort = addr.port;
        resolve();
      });
    });

    // Register Business A Owner
    const regA = await request(app).post('/api/v1/auth/register').send({
      email: 'owner.a@audit.test',
      password: 'Password123!',
      name: 'Owner A',
      businessName: 'Tenant A Bistro',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.data.tokens.accessToken;
    ownerARefresh = regA.body.data.tokens.refreshToken;
    businessAId = regA.body.data.scope.businessId;
    branchAId = regA.body.data.scope.activeBranchId;

    // Register Business B Owner
    const regB = await request(app).post('/api/v1/auth/register').send({
      email: 'owner.b@audit.test',
      password: 'Password123!',
      name: 'Owner B',
      businessName: 'Tenant B Cafe',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.tokens.accessToken;
    businessBId = regB.body.data.scope.businessId;
    branchBId = regB.body.data.scope.activeBranchId;

    // Create Branch A2 (Owner automatically granted assignedBranchIds)
    const brA2 = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Airport Annex',
        code: 'AIR',
        address: 'Terminal 2',
        phone: '9999999999',
      });
    expect(brA2.status).toBe(201);
    branchA2Id = brA2.body.data.id;

    // Invite Branch Manager + Waiter for Tenant A and activate via invite token
    const invManager = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        email: 'manager.a@audit.test',
        name: 'Manager A',
        role: SystemRoles.BRANCH_MANAGER,
        assignedBranchIds: [branchAId],
      });
    expect(invManager.status).toBe(201);
    managerAMembershipId = invManager.body.data.id;

    // P0-03: Newly invited user has TempPassword123! blocked and must accept-invite
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'manager.a@audit.test',
      password: 'TempPassword123!',
    });
    expect(badLogin.status).toBe(401);

    // Activate Manager A via inviteToken
    const mgrInviteRaw = 'mgr-invite-token-test';
    await UserModel.updateOne(
      { email: 'manager.a@audit.test' },
      {
        inviteTokenHash: crypto.createHash('sha256').update(mgrInviteRaw).digest('hex'),
        inviteExpires: new Date(Date.now() + 3600_000),
      }
    );
    const acceptMgr = await request(app).post('/api/v1/auth/accept-invite').send({
      token: mgrInviteRaw,
      password: 'ManagerPass123!',
    });
    expect(acceptMgr.status).toBe(200);
    managerAToken = acceptMgr.body.data.tokens.accessToken;

    const invWaiter = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        email: 'waiter.a@audit.test',
        name: 'Waiter A',
        role: SystemRoles.WAITER,
        assignedBranchIds: [branchAId],
      });
    expect(invWaiter.status).toBe(201);
    waiterAMembershipId = invWaiter.body.data.id;

    const waiterInviteRaw = 'waiter-invite-token-test';
    await UserModel.updateOne(
      { email: 'waiter.a@audit.test' },
      {
        inviteTokenHash: crypto.createHash('sha256').update(waiterInviteRaw).digest('hex'),
        inviteExpires: new Date(Date.now() + 3600_000),
      }
    );
    const acceptWaiter = await request(app).post('/api/v1/auth/accept-invite').send({
      token: waiterInviteRaw,
      password: 'WaiterPass123!',
    });
    expect(acceptWaiter.status).toBe(200);
    waiterAToken = acceptWaiter.body.data.tokens.accessToken;

    // Seed catalog & table for Tenant A
    const catRes = await request(app)
      .post('/api/v1/menu/categories')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ name: 'Mains', sortOrder: 1 });
    expect(catRes.status).toBe(201);
    categoryAId = catRes.body.data.id;

    const modRes = await request(app)
      .post('/api/v1/modifiers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Size',
        selectionType: 'single',
        minSelections: 0,
        maxSelections: 1,
        options: [
          { name: 'Regular', priceInPaise: 0, isAvailable: true },
          { name: 'Large', priceInPaise: 12000, isAvailable: true },
        ],
      });
    expect(modRes.status).toBe(201);
    modGroupAId = modRes.body.data.id;
    modOptionLargeId = modRes.body.data.options[1]?.id || modRes.body.data.options[1]?._id;

    const itemRes = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        categoryId: categoryAId,
        name: 'Truffle Burger',
        priceInPaise: 30000,
        modifierGroupIds: [modGroupAId],
        station: 'kitchen',
      });
    expect(itemRes.status).toBe(201);
    menuItemAId = itemRes.body.data.id;

    const tableRes = await request(app)
      .post('/api/v1/tables')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ number: 'T-01', capacity: 4, floor: 'Main Floor' });
    expect(tableRes.status).toBe(201);
    tableAId = tableRes.body.data.id;

    // Tenant B modifier
    const modBRes = await request(app)
      .post('/api/v1/modifiers')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({
        name: 'Foreign',
        selectionType: 'single',
        minSelections: 0,
        maxSelections: 1,
        options: [{ name: 'Free', priceInPaise: 0, isAvailable: true }],
      });
    expect(modBRes.status).toBe(201);
    modGroupBId = modBRes.body.data.id;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('P0-01: forgot-password never exposes resetToken in response', async () => {
    const res = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'owner.a@audit.test',
    });
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('resetToken');
  });

  it('P0-02: attendance routes reject unauthenticated access and isolate tenants', async () => {
    const unauthPost = await request(app).post('/api/v1/staff/attendance/check-in').send({});
    expect(unauthPost.status).toBe(401);

    const unauthGet = await request(app).get('/api/v1/staff/attendance');
    expect(unauthGet.status).toBe(401);

    const waiterCheckIn = await request(app)
      .post('/api/v1/staff/attendance/check-in')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        photoUrl: 'https://example.com/waiter-selfie.jpg',
        location: { address: 'Main Floor' },
        notes: 'Shift start',
      });
    expect(waiterCheckIn.status).toBe(201);
    expect(waiterCheckIn.body.data.staffEmail).toBe('waiter.a@audit.test');

    const tenantBAttendance = await request(app)
      .get('/api/v1/staff/attendance')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(tenantBAttendance.status).toBe(200);
    expect(tenantBAttendance.body.data).toHaveLength(0);
  });

  it('P0-03 & RBAC: manager cannot invite owner; waiter blocked from invoices/staff list/audit logs', async () => {
    const esc = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({
        email: 'evil.owner@audit.test',
        name: 'Evil',
        role: SystemRoles.OWNER,
        assignedBranchIds: [branchAId],
      });
    expect(esc.status).toBe(403);

    const waiterInv = await request(app)
      .get('/api/v1/invoices')
      .set('Authorization', `Bearer ${waiterAToken}`);
    expect(waiterInv.status).toBe(403);

    const waiterStaff = await request(app)
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${waiterAToken}`);
    expect(waiterStaff.status).toBe(403);

    const waiterAudit = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${waiterAToken}`);
    expect(waiterAudit.status).toBe(403);

    const ownerAudit = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(ownerAudit.status).toBe(200);
    expect(Array.isArray(ownerAudit.body.data.items)).toBe(true);
  });

  it('P0-06: modifier prices are strictly server-derived; rejects foreign/negative modifier tampering', async () => {
    // Attempt negative modifier price tampering via client JSON
    const badPrice = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        orderType: 'takeaway',
        items: [
          {
            menuItemId: menuItemAId,
            quantity: 1,
            modifiers: [{ name: 'Size', optionName: 'Large', priceInPaise: -25000 }],
          },
        ],
      });
    // Either validation rejects priceInPaise OR server ignores client price and bills DB 12000 paise
    expect([201, 400]).toContain(badPrice.status);
    if (badPrice.status === 201) {
      expect(badPrice.body.data.subtotal).toBe(42000); // 30000 + 12000 (not 5000!)
    }

    // Valid modifier by modifierGroupId + modifierOptionId ignoring fake client price
    const validMod = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        orderType: 'takeaway',
        items: [
          {
            menuItemId: menuItemAId,
            quantity: 1,
            modifiers: [
              {
                modifierGroupId: modGroupAId,
                modifierOptionId: modOptionLargeId,
              },
            ],
          },
        ],
      });
    expect(validMod.status).toBe(201);
    expect(validMod.body.data.subtotal).toBe(42000);

    // Foreign tenant modifier ID rejected
    const foreignMod = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        orderType: 'takeaway',
        items: [
          {
            menuItemId: menuItemAId,
            quantity: 1,
            modifiers: [{ modifierGroupId: modGroupBId, optionName: 'Free' }],
          },
        ],
      });
    expect(foreignMod.status).toBe(400);
  });

  it('P0-04, LEDGER-RACE, CANCEL-KOT, IDEM-RACE: atomic payments, cumulative refund cap, and cancel cascade', async () => {
    // 1. Concurrent idempotent order creation
    const idemKey = `conc-ord-${Date.now()}`;
    const [o1, o2] = await Promise.all([
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${waiterAToken}`)
        .send({
          orderType: 'dine_in',
          tableId: tableAId,
          idempotencyKey: idemKey,
          items: [{ menuItemId: menuItemAId, quantity: 1 }],
        }),
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${waiterAToken}`)
        .send({
          orderType: 'dine_in',
          tableId: tableAId,
          idempotencyKey: idemKey,
          items: [{ menuItemId: menuItemAId, quantity: 1 }],
        }),
    ]);
    expect(o1.status).toBe(201);
    expect(o2.status).toBe(201);
    expect(o1.body.data.id).toBe(o2.body.data.id);

    const orderId = o1.body.data.id;
    const grandTotal = o1.body.data.grandTotal; // 30000 + 5% = 31500

    // 2. Checkout order -> Invoice
    const invRes = await request(app)
      .post(`/api/v1/invoices/checkout/${orderId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({});
    expect(invRes.status).toBe(201);
    const invoiceId = invRes.body.data.id;

    // 3. Concurrent full-payment race: exactly 1 succeeds (201), 1 rejected (409)
    const [p1, p2] = await Promise.all([
      request(app)
        .post(`/api/v1/invoices/${invoiceId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ method: PaymentMethod.UPI, amount: grandTotal }),
      request(app)
        .post(`/api/v1/invoices/${invoiceId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ method: PaymentMethod.CASH, amount: grandTotal }),
    ]);
    const statuses = [p1.status, p2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const settledInv = await InvoiceModel.findById(invoiceId);
    expect(settledInv?.paidAmount).toBe(grandTotal);
    expect(settledInv?.status).toBe(InvoiceStatus.PAID);

    const paymentId = p1.status === 201 ? p1.body.data.id : p2.body.data.id;

    // 4. Cumulative refund cap: 2x 60% refunds -> second fails 400
    const sixtyPct = Math.round(grandTotal * 0.6);
    const r1 = await request(app)
      .post(`/api/v1/invoices/${invoiceId}/refunds`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ paymentId, amount: sixtyPct, reason: 'Guest complaint partial' });
    expect(r1.status).toBe(201);

    const r2 = await request(app)
      .post(`/api/v1/invoices/${invoiceId}/refunds`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ paymentId, amount: sixtyPct, reason: 'Duplicate refund exploit' });
    expect(r2.status).toBe(400);

    // 5. Cancelled order cascades KOT CANCELLED and cannot be checked out
    const ordCancelTarget = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        orderType: 'takeaway',
        items: [{ menuItemId: menuItemAId, quantity: 1 }],
      });
    expect(ordCancelTarget.status).toBe(201);
    const cancelId = ordCancelTarget.body.data.id;

    const cancelRes = await request(app)
      .patch(`/api/v1/orders/${cancelId}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: OrderStatus.CANCELLED, reason: 'Customer walked out' });
    expect(cancelRes.status).toBe(200);

    const cancelledCheckout = await request(app)
      .post(`/api/v1/invoices/checkout/${cancelId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({});
    expect(cancelledCheckout.status).toBe(409);

    const kots = await KotTicketModel.find({ orderId: cancelId });
    expect(kots.length).toBeGreaterThan(0);
    expect(kots[0].status).toBe(KotStatus.CANCELLED);

    const resurrectKot = await request(app)
      .patch(`/api/v1/kitchen/tickets/${kots[0]._id.toString()}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: KotStatus.READY });
    expect(resurrectKot.status).toBe(409);
  });

  it('TENANT-BRANCH, INPUT-CRASH & TOKEN-REVOCATION: branch switch, malformed input, and socket revocation', async () => {
    // 1. Owner switches to newly created Branch A2
    const switchRes = await request(app)
      .post('/api/v1/auth/switch-branch')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ branchId: branchA2Id });
    expect(switchRes.status).toBe(200);
    const branch2Token = switchRes.body.data.accessToken;

    const branch2Tables = await request(app)
      .get('/api/v1/tables')
      .set('Authorization', `Bearer ${branch2Token}`);
    expect(branch2Tables.status).toBe(200);
    expect(branch2Tables.body.data).toHaveLength(0);

    // 2. Invalid ObjectId & ReDoS regex do not return 500
    const badId = await request(app)
      .get('/api/v1/orders/not-an-objectid')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(badId.status).toBe(400);

    const redos = await request(app)
      .get('/api/v1/orders?search=%5B')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(redos.status).toBe(200);

    // 3. Socket cross-tenant room blocked
    const sock: ClientSocket = Client(`http://localhost:${serverPort}`, {
      auth: { token: waiterAToken },
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise<void>((resolve, reject) => {
      sock.on('connect', () => resolve());
      sock.on('connect_error', (err) => reject(err));
    });

    const badRoomAck = await new Promise<any>((resolve) => {
      sock.emit('join_room', `business:${businessBId}:branch:${branchBId}:kitchen`, resolve);
    });
    expect(badRoomAck.success).toBe(false);
    sock.disconnect();

    // 4. Refresh rotation works & Logout revokes access+refresh tokens
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: ownerARefresh });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(logoutRes.status).toBe(200);

    const revokedHttp = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(revokedHttp.status).toBe(401);

    // Prevent unused var warnings
    expect(businessAId).toBeTruthy();
    expect(managerAMembershipId).toBeTruthy();
    expect(waiterAMembershipId).toBeTruthy();
  });

  it('BATCH-1: multi-business switch-branch isolation, suspended staff re-invite, and soft-deleted category filtering', async () => {
    // Re-authenticate Owner A after logout test
    const ownerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner.a@audit.test',
      password: 'Password123!',
    });
    expect(ownerLogin.status).toBe(200);
    const freshOwnerAToken = ownerLogin.body.data.tokens.accessToken;

    // 1. Add Manager A to Tenant B as well (multi-business user), then ensure Tenant A token cannot switch to Branch B
    const multiBizInvite = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({
        email: 'manager.a@audit.test',
        name: 'Manager A',
        role: SystemRoles.BRANCH_MANAGER,
        assignedBranchIds: [branchBId],
      });
    expect(multiBizInvite.status).toBe(201);

    const mgrCrossSwitch = await request(app)
      .post('/api/v1/auth/switch-branch')
      .set('Authorization', `Bearer ${managerAToken}`)
      .send({ branchId: branchBId });
    expect(mgrCrossSwitch.status).toBe(403);

    const ownerCrossSwitch = await request(app)
      .post('/api/v1/auth/switch-branch')
      .set('Authorization', `Bearer ${freshOwnerAToken}`)
      .send({ branchId: branchBId });
    expect(ownerCrossSwitch.status).toBe(403);

    // 2. Suspend Waiter A, verify access revoked, then re-invite cleanly
    const delWaiter = await request(app)
      .delete(`/api/v1/staff/${waiterAMembershipId}`)
      .set('Authorization', `Bearer ${freshOwnerAToken}`);
    expect(delWaiter.status).toBe(200);

    const blockedAfterSuspend = await request(app)
      .get('/api/v1/tables')
      .set('Authorization', `Bearer ${waiterAToken}`);
    expect(blockedAfterSuspend.status).toBe(401);

    const reinviteWaiter = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${freshOwnerAToken}`)
      .send({
        email: 'waiter.a@audit.test',
        name: 'Waiter A',
        role: SystemRoles.WAITER,
        assignedBranchIds: [branchAId],
      });
    expect(reinviteWaiter.status).toBe(201);
    expect(reinviteWaiter.body.data.status).toBe('active');

    // Re-inviting already active member still returns 409
    const dupReinvite = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${freshOwnerAToken}`)
      .send({
        email: 'waiter.a@audit.test',
        name: 'Waiter A',
        role: SystemRoles.WAITER,
        assignedBranchIds: [branchAId],
      });
    expect(dupReinvite.status).toBe(409);

    // Deactivated user cannot be invited
    const tempDeactUser = await UserModel.create({
      email: 'deactivated.staff@audit.test',
      passwordHash: 'locked',
      name: 'Deactivated User',
      isActive: false,
    });
    expect(tempDeactUser._id).toBeTruthy();
    const invDeact = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${freshOwnerAToken}`)
      .send({
        email: 'deactivated.staff@audit.test',
        name: 'Deactivated User',
        role: SystemRoles.WAITER,
        assignedBranchIds: [branchAId],
      });
    expect(invDeact.status).toBe(400);

    // 3. Soft-deleting a category excludes its items from /api/v1/menu/ordering
    const tempCat = await request(app)
      .post('/api/v1/menu/categories')
      .set('Authorization', `Bearer ${freshOwnerAToken}`)
      .send({ name: 'Seasonal Specials', sortOrder: 9 });
    expect(tempCat.status).toBe(201);
    const tempCatId = tempCat.body.data.id;

    const tempItem = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', `Bearer ${freshOwnerAToken}`)
      .send({
        categoryId: tempCatId,
        name: 'Seasonal Mango Tart',
        priceInPaise: 25000,
        station: 'kitchen',
      });
    expect(tempItem.status).toBe(201);

    const beforeDelMenu = await request(app)
      .get('/api/v1/menu/ordering')
      .set('Authorization', `Bearer ${freshOwnerAToken}`);
    expect(beforeDelMenu.status).toBe(200);
    expect(beforeDelMenu.body.data.some((i: any) => i.id === tempItem.body.data.id)).toBe(true);

    const delCat = await request(app)
      .delete(`/api/v1/menu/categories/${tempCatId}`)
      .set('Authorization', `Bearer ${freshOwnerAToken}`);
    expect(delCat.status).toBe(200);

    const afterDelMenu = await request(app)
      .get('/api/v1/menu/ordering')
      .set('Authorization', `Bearer ${freshOwnerAToken}`);
    expect(afterDelMenu.status).toBe(200);
    expect(afterDelMenu.body.data.some((i: any) => i.id === tempItem.body.data.id)).toBe(false);
  });

  it('BATCH-2: checkout state machine, concurrent refund cap against split payments, idempotent refund rollback, and burst order/KOT numbers', async () => {
    const ownerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner.a@audit.test',
      password: 'Password123!',
    });
    expect(ownerLogin.status).toBe(200);
    const freshOwnerToken = ownerLogin.body.data.tokens.accessToken;

    const sampleItem = [
      {
        menuItemId: menuItemAId,
        nameSnapshot: 'Truffle Burger',
        priceSnapshot: 10000,
        taxRateSnapshot: 5,
        quantity: 1,
        modifiers: [],
      },
    ];

    // 1. Checkout rejects DRAFT and CLOSED orders with 409 INVALID_ORDER_STATE
    const draftOrd = await OrderModel.create({
      businessId: businessAId,
      branchId: branchAId,
      orderNumber: `ORD-DRAFT-${Date.now()}`,
      orderType: 'takeaway',
      status: OrderStatus.DRAFT,
      items: sampleItem,
      subtotal: 10000,
      taxTotal: 500,
      serviceCharge: 0,
      discountTotal: 0,
      grandTotal: 10500,
      createdBy: new mongoose.Types.ObjectId(),
    });
    const draftCheckout = await request(app)
      .post(`/api/v1/invoices/checkout/${draftOrd._id.toString()}`)
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({});
    expect(draftCheckout.status).toBe(409);
    expect(draftCheckout.body.error.code).toBe('INVALID_ORDER_STATE');

    const closedOrd = await OrderModel.create({
      businessId: businessAId,
      branchId: branchAId,
      orderNumber: `ORD-CLOSED-${Date.now()}`,
      orderType: 'takeaway',
      status: OrderStatus.CLOSED,
      items: sampleItem,
      subtotal: 10000,
      taxTotal: 500,
      serviceCharge: 0,
      discountTotal: 0,
      grandTotal: 10500,
      createdBy: new mongoose.Types.ObjectId(),
    });
    const closedCheckout = await request(app)
      .post(`/api/v1/invoices/checkout/${closedOrd._id.toString()}`)
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({});
    expect(closedCheckout.status).toBe(409);
    expect(closedCheckout.body.error.code).toBe('INVALID_ORDER_STATE');

    // 2. Split payments (2x 15750 = 31500) + concurrent 60% refunds (2x 9500) on Payment 1
    const splitOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({
        orderType: 'takeaway',
        items: [{ menuItemId: menuItemAId, quantity: 1 }],
      });
    expect(splitOrder.status).toBe(201);
    const splitInvRes = await request(app)
      .post(`/api/v1/invoices/checkout/${splitOrder.body.data.id}`)
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({});
    expect(splitInvRes.status).toBe(201);
    const splitInvoiceId = splitInvRes.body.data.id;

    const p1 = await request(app)
      .post(`/api/v1/invoices/${splitInvoiceId}/payments`)
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({ method: PaymentMethod.CASH, amount: 15750 });
    expect(p1.status).toBe(201);
    const p2 = await request(app)
      .post(`/api/v1/invoices/${splitInvoiceId}/payments`)
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({ method: PaymentMethod.UPI, amount: 15750 });
    expect(p2.status).toBe(201);

    const p1Id = p1.body.data.id;
    const p2Id = p2.body.data.id;

    const [cr1, cr2] = await Promise.all([
      request(app)
        .post(`/api/v1/invoices/${splitInvoiceId}/refunds`)
        .set('Authorization', `Bearer ${freshOwnerToken}`)
        .send({ paymentId: p1Id, amount: 9500, reason: 'Concurrent partial refund 1' }),
      request(app)
        .post(`/api/v1/invoices/${splitInvoiceId}/refunds`)
        .set('Authorization', `Bearer ${freshOwnerToken}`)
        .send({ paymentId: p1Id, amount: 9500, reason: 'Concurrent partial refund 2' }),
    ]);
    const refundStatuses = [cr1.status, cr2.status].sort();
    expect(refundStatuses[0]).toBe(201);
    expect([400, 409]).toContain(refundStatuses[1]);

    const p1Refunds = await RefundModel.find({ paymentId: p1Id });
    expect(p1Refunds).toHaveLength(1);
    expect(p1Refunds[0].amount).toBe(9500);

    const afterSplitRefundInv = await InvoiceModel.findById(splitInvoiceId);
    expect(afterSplitRefundInv?.paidAmount).toBe(31500 - 9500);

    // 3. Idempotent refund (2x concurrent within payment cap) decrements ledger exactly once
    const refIdemKey = `idem-refund-${Date.now()}`;
    const [ir1, ir2] = await Promise.all([
      request(app)
        .post(`/api/v1/invoices/${splitInvoiceId}/refunds`)
        .set('Authorization', `Bearer ${freshOwnerToken}`)
        .send({
          paymentId: p2Id,
          amount: 10000,
          reason: 'Idempotent refund test',
          idempotencyKey: refIdemKey,
        }),
      request(app)
        .post(`/api/v1/invoices/${splitInvoiceId}/refunds`)
        .set('Authorization', `Bearer ${freshOwnerToken}`)
        .send({
          paymentId: p2Id,
          amount: 10000,
          reason: 'Idempotent refund test',
          idempotencyKey: refIdemKey,
        }),
    ]);
    expect(ir1.status).toBe(201);
    expect(ir2.status).toBe(201);
    expect(ir1.body.data.id).toBe(ir2.body.data.id);

    const p2Refunds = await RefundModel.find({ paymentId: p2Id });
    expect(p2Refunds).toHaveLength(1);
    const invAfterIdem = await InvoiceModel.findById(splitInvoiceId);
    expect(invAfterIdem?.paidAmount).toBe(12000);

    // 4. Burst concurrent order creation (5 concurrent orders without idempotencyKey)
    const burst = await Promise.all(
      Array.from({ length: 5 }).map((_, idx) =>
        request(app)
          .post('/api/v1/orders')
          .set('Authorization', `Bearer ${freshOwnerToken}`)
          .send({
            orderType: 'takeaway',
            notes: `Burst ${idx}`,
            items: [{ menuItemId: menuItemAId, quantity: 1 }],
          })
      )
    );
    burst.forEach((res) => expect(res.status).toBe(201));
    const uniqueNums = new Set(burst.map((res) => res.body.data.orderNumber));
    expect(uniqueNums.size).toBe(5);
  });

  it('BATCH-3: unassigned hotel room-type overbooking prevention and timezone-aware Dashboard KPIs', async () => {
    const ownerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner.a@audit.test',
      password: 'Password123!',
    });
    expect(ownerLogin.status).toBe(200);
    const freshOwnerToken = ownerLogin.body.data.tokens.accessToken;

    // 1. Hotel RoomType with 2 physical rooms: unassigned reservations consume capacity
    const rtRes = await request(app)
      .post('/api/v1/hotel/room-types')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({
        name: 'Audit Suite',
        code: 'ASW',
        basePriceInPaise: 500000,
        maxAdults: 2,
        maxChildren: 1,
      });
    expect(rtRes.status).toBe(201);
    const rtId = rtRes.body.data.id;

    const r1Res = await request(app)
      .post('/api/v1/hotel/rooms')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({ roomNumber: '301', floor: '3rd Floor', roomTypeId: rtId });
    expect(r1Res.status).toBe(201);

    const r2Res = await request(app)
      .post('/api/v1/hotel/rooms')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({ roomNumber: '302', floor: '3rd Floor', roomTypeId: rtId });
    expect(r2Res.status).toBe(201);

    const guestRes = await request(app)
      .post('/api/v1/hotel/guests')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({ name: 'Audit Guest', phone: '9888877777' });
    expect(guestRes.status).toBe(201);
    const guestId = guestRes.body.data.id;

    // Booking 1 without roomId
    const res1 = await request(app)
      .post('/api/v1/hotel/reservations')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({
        guestId,
        roomTypeId: rtId,
        checkInDate: '2027-02-10T14:00:00.000Z',
        checkOutDate: '2027-02-12T11:00:00.000Z',
      });
    expect(res1.status).toBe(201);

    const availAfter1 = await request(app)
      .get('/api/v1/hotel/availability')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .query({
        roomTypeId: rtId,
        checkInDate: '2027-02-10T14:00:00.000Z',
        checkOutDate: '2027-02-12T11:00:00.000Z',
      });
    expect(availAfter1.status).toBe(200);
    expect(availAfter1.body.data.totalRooms).toBe(2);
    expect(availAfter1.body.data.availableCount).toBe(1);
    expect(availAfter1.body.data.availableRooms).toHaveLength(1);

    // Booking 2 without roomId consumes the 2nd room capacity
    const res2 = await request(app)
      .post('/api/v1/hotel/reservations')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({
        guestId,
        roomTypeId: rtId,
        checkInDate: '2027-02-10T14:00:00.000Z',
        checkOutDate: '2027-02-12T11:00:00.000Z',
      });
    expect(res2.status).toBe(201);

    // Booking 3 must be rejected with 409 NO_ROOMS_AVAILABLE (even with specific roomId or unassigned)
    const res3 = await request(app)
      .post('/api/v1/hotel/reservations')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .send({
        guestId,
        roomTypeId: rtId,
        roomId: r1Res.body.data.id,
        checkInDate: '2027-02-11T14:00:00.000Z',
        checkOutDate: '2027-02-12T11:00:00.000Z',
      });
    expect(res3.status).toBe(409);
    expect(res3.body.error.code).toBe('NO_ROOMS_AVAILABLE');

    // Non-overlapping dates still show full capacity
    const futureAvail = await request(app)
      .get('/api/v1/hotel/availability')
      .set('Authorization', `Bearer ${freshOwnerToken}`)
      .query({
        roomTypeId: rtId,
        checkInDate: '2027-02-15T14:00:00.000Z',
        checkOutDate: '2027-02-17T11:00:00.000Z',
      });
    expect(futureAvail.status).toBe(200);
    expect(futureAvail.body.data.availableCount).toBe(2);

    // 2. Dashboard KPI excludes cancelled orders & cancelled/served KOTs, and uses business timezone
    const activeKots = await KotTicketModel.countDocuments({
      businessId: businessAId,
      branchId: branchAId,
      status: { $in: [KotStatus.NEW, KotStatus.PREPARING, KotStatus.READY] },
    });

    const kpiRes = await request(app)
      .get('/api/v1/reports/dashboard-kpi')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(kpiRes.status).toBe(200);
    expect(kpiRes.body.data.kitchenTickets.total).toBe(activeKots);

    // Timezone boundary test: 2026-12-10T20:00:00Z is 2026-12-11T01:30:00+05:30 in Asia/Kolkata
    const midnightOrder = await OrderModel.create({
      businessId: businessAId,
      branchId: branchAId,
      orderNumber: `ORD-TZ-${Date.now()}`,
      orderType: 'takeaway',
      status: OrderStatus.PLACED,
      items: [
        {
          menuItemId: menuItemAId,
          nameSnapshot: 'Truffle Burger',
          priceSnapshot: 20000,
          taxRateSnapshot: 5,
          quantity: 1,
          modifiers: [],
        },
      ],
      subtotal: 20000,
      taxTotal: 1000,
      serviceCharge: 0,
      discountTotal: 0,
      grandTotal: 21000,
      createdBy: new mongoose.Types.ObjectId(),
      createdAt: new Date('2026-12-10T20:00:00.000Z'),
      updatedAt: new Date('2026-12-10T20:00:00.000Z'),
    });
    expect(midnightOrder._id).toBeTruthy();

    const kpiDec11 = await request(app)
      .get('/api/v1/reports/dashboard-kpi?date=2026-12-11')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(kpiDec11.status).toBe(200);
    expect(kpiDec11.body.data.todayOrdersCount).toBeGreaterThanOrEqual(1);
  });

  it('BATCH-4: optional pagination metadata, bounded query caps, and query validation', async () => {
    const ownerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner.a@audit.test',
      password: 'Password123!',
    });
    expect(ownerLogin.status).toBe(200);
    const freshOwnerToken = ownerLogin.body.data.tokens.accessToken;

    // 1. Paginated menu items, KOTs, and hotel rooms preserve data[] and return meta
    const menuPage1 = await request(app)
      .get('/api/v1/menu/items?page=1&limit=1')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(menuPage1.status).toBe(200);
    expect(Array.isArray(menuPage1.body.data)).toBe(true);
    expect(menuPage1.body.data).toHaveLength(1);
    expect(menuPage1.body.meta).toEqual(
      expect.objectContaining({
        page: 1,
        limit: 1,
      })
    );
    expect(menuPage1.body.meta.total).toBeGreaterThanOrEqual(2);

    const kotPage1 = await request(app)
      .get('/api/v1/kitchen/tickets?page=1&limit=2')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(kotPage1.status).toBe(200);
    expect(Array.isArray(kotPage1.body.data)).toBe(true);
    expect(kotPage1.body.data.length).toBeLessThanOrEqual(2);
    expect(kotPage1.body.meta).toEqual(
      expect.objectContaining({
        page: 1,
        limit: 2,
      })
    );

    const roomsPage1 = await request(app)
      .get('/api/v1/hotel/rooms?page=1&limit=1')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(roomsPage1.status).toBe(200);
    expect(Array.isArray(roomsPage1.body.data)).toBe(true);
    expect(roomsPage1.body.data).toHaveLength(1);
    expect(roomsPage1.body.meta.total).toBeGreaterThanOrEqual(2);

    // 2. Query validation catches malformed branchId on attendance and excessive limit on menu/rooms
    const badAttBranch = await request(app)
      .get('/api/v1/staff/attendance?branchId=not-an-id')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(badAttBranch.status).toBe(400);

    const badLimit = await request(app)
      .get('/api/v1/hotel/rooms?limit=500')
      .set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(badLimit.status).toBe(400);
  });
});
