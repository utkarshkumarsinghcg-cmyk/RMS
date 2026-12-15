import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../../src/app';
import { initSocketServer } from '../../src/realtime/socket';
import { OrderModel } from '../../src/models/Order.model';
import { RestaurantUsageType, SystemRoles, formatPaise } from '@rms/constants';

const TEST_MONGO_URI =
  process.env.TEST_DYNAMIC_MONGODB_URI || 'mongodb://localhost:27017/rms_dynamic_test_20261207';

describe('Dynamic Multi-Tenant Customization, Staff Onboarding & Public QR Dining Suite', () => {
  const app = createApp();
  let server: http.Server;

  let ownerToken = '';
  let businessId = '';
  let branchId = '';
  let tableId = '';
  let categoryId = '';
  let modifierGroupId = '';
  let modifierOptId = '';
  let itemId = '';
  let tempItemId = '';
  let publicOrderId = '';

  let secondOwnerToken = '';

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await OrderModel.syncIndexes();

    server = http.createServer(app);
    initSocketServer(server);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('registers a customized café tenant with USD currency and usage presets', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Elena Vance',
        email: 'elena@velvetcafe.test',
        password: 'Password123!',
        phone: '+1 415 555 0101',
        businessName: 'Velvet Roast Café',
        tagline: 'Small-Batch Espresso & Pastries',
        usageType: RestaurantUsageType.CAFE,
        currency: 'USD',
        timezone: 'America/Los_Angeles',
        branchName: 'Mission Roastery',
        branchAddress: '742 Valencia St, San Francisco',
        branchPhone: '+1 415 555 0199',
      });

    expect(res.status).toBe(201);
    ownerToken = res.body.data.tokens.accessToken;
    businessId = res.body.data.scope.businessId;
    branchId = res.body.data.scope.activeBranchId;

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(me.status).toBe(200);
    expect(me.body.data.business.name).toBe('Velvet Roast Café');
    expect(me.body.data.business.currency).toBe('USD');
    expect(me.body.data.business.usageType).toBe(RestaurantUsageType.CAFE);
    expect(me.body.data.business.modules.cafe).toBe(true);
    expect(me.body.data.business.kitchenStations.some((s: any) => s.id === 'bar')).toBe(true);
    expect(formatPaise(1250, { currency: me.body.data.business.currency })).toBe('$12.50');
  });

  it('customizes branding, feature toggles, tax rates, and custom kitchen stations', async () => {
    const patch = await request(app)
      .patch('/api/v1/businesses/current')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        branding: {
          tagline: 'Specialty Matcha & Espresso Bar',
          primaryColor: '#059669',
          receiptFooter: 'See you tomorrow morning!',
        },
        taxSettings: {
          taxRatePercent: 8,
          serviceChargePercent: 2,
        },
        features: {
          dineIn: true,
          qsr: true,
          qrOrdering: true,
          kitchenDisplay: true,
          reservations: false,
          reports: true,
        },
        kitchenStations: [
          { id: 'matcha_bar', label: 'Matcha & Espresso Bar' },
          { id: 'bakery', label: 'Pastry Counter' },
        ],
      });

    expect(patch.status).toBe(200);
    expect(patch.body.data.branding.primaryColor).toBe('#059669');
    expect(patch.body.data.kitchenStations).toHaveLength(2);
    expect(patch.body.data.kitchenStations[0].id).toBe('matcha_bar');
  });

  it('supports both inviteUrl onboarding and direct-password staff creation', async () => {
    // 1. Invite link onboarding
    const inviteRes = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Marco Barista',
        email: 'marco@velvetcafe.test',
        role: SystemRoles.CHEF,
        assignedBranchIds: [branchId],
      });

    expect(inviteRes.status).toBe(201);
    expect(inviteRes.body.data.status).toBe('invited');
    expect(inviteRes.body.data.inviteUrl).toContain('/accept-invite?token=');

    // 2. Direct password staff creation
    const directRes = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Chloe Server',
        email: 'chloe@velvetcafe.test',
        role: SystemRoles.WAITER,
        assignedBranchIds: [branchId],
        initialPassword: 'StaffPass123!',
      });

    expect(directRes.status).toBe(201);
    expect(directRes.body.data.status).toBe('active');
    expect(directRes.body.data.inviteUrl).toBeUndefined();

    // Verify direct-password staff can immediately log in
    const staffLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'chloe@velvetcafe.test', password: 'StaffPass123!' });
    expect(staffLogin.status).toBe(200);
    expect(staffLogin.body.data.scope.businessId).toBe(businessId);
  });

  it('creates custom menu catalog with modifiers and supports item deletion with tenant isolation', async () => {
    const catRes = await request(app)
      .post('/api/v1/menu/categories')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Signature Lattes', sortOrder: 1 });
    expect(catRes.status).toBe(201);
    categoryId = catRes.body.data.id;

    const modRes = await request(app)
      .post('/api/v1/modifiers')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Milk Choice',
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { name: 'Whole Milk', priceInPaise: 0 },
          { name: 'Oat Milk', priceInPaise: 150 },
        ],
      });
    expect(modRes.status).toBe(201);
    modifierGroupId = modRes.body.data.id;
    modifierOptId = modRes.body.data.options[1].id;

    const itemRes = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        categoryId,
        name: 'Iced Ceremonial Matcha',
        description: 'Uji stone-ground green tea over ice',
        priceInPaise: 600,
        station: 'matcha_bar',
        isVeg: true,
        prepTimeMinutes: 4,
        isPopular: true,
        modifierGroupIds: [modifierGroupId],
      });
    expect(itemRes.status).toBe(201);
    expect(itemRes.body.data.station).toBe('matcha_bar');
    expect(itemRes.body.data.isPopular).toBe(true);
    itemId = itemRes.body.data.id;

    const tempRes = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        categoryId,
        name: 'Temporary Seasonal Tea',
        priceInPaise: 450,
        station: 'matcha_bar',
      });
    expect(tempRes.status).toBe(201);
    tempItemId = tempRes.body.data.id;

    // Register a second separate restaurant to verify cross-tenant delete is rejected
    const secondReg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Other Owner',
        email: 'other@bistro.test',
        password: 'Password123!',
        businessName: 'Other Bistro',
      });
    expect(secondReg.status).toBe(201);
    secondOwnerToken = secondReg.body.data.tokens.accessToken;

    const crossDelete = await request(app)
      .delete(`/api/v1/menu/items/${tempItemId}`)
      .set('Authorization', `Bearer ${secondOwnerToken}`);
    expect(crossDelete.status).toBe(404);

    // Owner deletes their own temporary item cleanly
    const ownDelete = await request(app)
      .delete(`/api/v1/menu/items/${tempItemId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownDelete.status).toBe(200);
  });

  it('serves tenant-scoped public QR table menu, places real KDS orders, and tracks live status', async () => {
    const tblRes = await request(app)
      .post('/api/v1/tables')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ number: 'PATIO-1', capacity: 4, floor: 'Patio' });
    expect(tblRes.status).toBe(201);
    tableId = tblRes.body.data.id;

    // Public QR Menu lookup
    const menuRes = await request(app).get(`/api/v1/public/table/${tableId}`);
    expect(menuRes.status).toBe(200);
    expect(menuRes.body.data.restaurant.name).toBe('Velvet Roast Café');
    expect(menuRes.body.data.restaurant.currency).toBe('USD');
    expect(menuRes.body.data.restaurant.branding.primaryColor).toBe('#059669');
    expect(menuRes.body.data.table.number).toBe('PATIO-1');
    expect(menuRes.body.data.items).toHaveLength(1);
    expect(menuRes.body.data.items[0].name).toBe('Iced Ceremonial Matcha');

    // Place real dine-in order via QR endpoint (600 base + 150 oat milk = 750 * 2 = 1500 subtotal + 8% tax 120 + 2% service 30 = 1650)
    const orderRes = await request(app)
      .post(`/api/v1/public/table/${tableId}/orders`)
      .set('Idempotency-Key', 'qr-order-test-1')
      .send({
        customerName: 'Jordan',
        items: [
          {
            menuItemId: itemId,
            quantity: 2,
            modifiers: [
              {
                modifierGroupId,
                modifierOptionId: modifierOptId,
                name: 'Milk Choice',
                optionName: 'Oat Milk',
              },
            ],
          },
        ],
      });

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.subtotal).toBe(1500);
    expect(orderRes.body.data.taxTotal).toBe(120);
    expect(orderRes.body.data.serviceCharge).toBe(30);
    expect(orderRes.body.data.grandTotal).toBe(1650);
    publicOrderId = orderRes.body.data.id;

    // Verify KOT was routed to restaurant's custom 'matcha_bar' station
    const kdsRes = await request(app)
      .get('/api/v1/kitchen/tickets?station=matcha_bar')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(kdsRes.status).toBe(200);
    expect(kdsRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(kdsRes.body.data[0].station).toBe('matcha_bar');
    expect(kdsRes.body.data[0].tableNumber).toBe('PATIO-1');

    // Public order status lookup requires matching branchId
    const trackOk = await request(app).get(`/api/v1/public/orders/${publicOrderId}?branchId=${branchId}`);
    expect(trackOk.status).toBe(200);
    expect(trackOk.body.data.grandTotal).toBe(1650);

    const fakeBranchId = new mongoose.Types.ObjectId().toString();
    const trackWrong = await request(app).get(`/api/v1/public/orders/${publicOrderId}?branchId=${fakeBranchId}`);
    expect(trackWrong.status).toBe(404);

    // Public QR service call
    const serviceRes = await request(app)
      .post(`/api/v1/public/table/${tableId}/service-request`)
      .send({ type: 'water', label: 'Sparkling Water' });
    expect(serviceRes.status).toBe(201);
    expect(serviceRes.body.data.status).toBe('sent');
  });
});
