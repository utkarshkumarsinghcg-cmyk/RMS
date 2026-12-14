/**
 * Full-stack smoke test through the Next.js proxy (cookie auth, REST, Socket.IO).
 * Needs: MongoDB replica set, API on :5000, `next start -p 3111`. Run via run-e2e.sh.
 * Node 22+ (uses --experimental-strip-types to import the web app's TypeScript helper).
 */
import { fileURLToPath } from 'url';
import path from 'path';
import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, '../../apps/web');
const { previewDiscount } = await import(path.join(web, 'src/lib/discount.ts'));
const require = createRequire(path.join(web, 'package.json'));
const { io } = require('socket.io-client');

const W = 'http://127.0.0.1:3111';
let cookies = {};
const jar = () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
const call = async (m, p, b) => {
  const r = await fetch(W + p, { method: m, headers: { 'content-type': 'application/json', cookie: jar() }, body: b ? JSON.stringify(b) : undefined, redirect: 'manual' });
  for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); cookies[kv.slice(0, i)] = kv.slice(i + 1); }
  let j = null; try { j = await r.json(); } catch {}
  return { s: r.status, j };
};
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + extra}`); };

// --- auth via cookies, through the Next proxy
let r = await call('POST', '/api/v1/auth/register', { email: `e2e${Date.now()}@rms.test`, password: 'Password123!', name: 'E2E Owner', businessName: 'E2E Bistro', usageType: 'hotel_restaurant' });
ok('register through web proxy sets session cookies', r.s === 201 && Object.keys(cookies).some((k) => /access|token/i.test(k)), JSON.stringify(cookies).slice(0, 80));
const me = await call('GET', '/api/v1/auth/me');
ok('cookie-authenticated /auth/me', me.s === 200 && me.j?.data?.user?.email, me.s);
const { businessId, activeBranchId } = me.j.data.scope;

// --- SSR of every dashboard route (client-rendered shells must at least serve)
for (const path of ['/dashboard', '/orders', '/invoices', '/staff', '/rooms', '/reservations', '/guests', '/room-types', '/housekeeping', '/notifications', '/audit', '/account', '/kitchen', '/login']) {
  const res = await fetch(W + path, { redirect: 'manual' });
  ok(`GET ${path} serves`, res.status === 200, res.status);
}

// --- menu + order
const cat = await call('POST', '/api/v1/menu/categories', { name: 'Mains', sortOrder: 1 });
const item = await call('POST', '/api/v1/menu/items', { categoryId: cat.j.data.id, name: 'Paneer Tikka', priceInPaise: 33300, station: 'kitchen' });
const table = await call('POST', '/api/v1/tables', { number: 'T1', capacity: 4, floor: 'Ground' });
const mkOrder = async (qty = 3) => (await call('POST', '/api/v1/orders', { orderType: 'takeaway', items: [{ menuItemId: item.j.data.id, quantity: qty }] })).j.data;

// --- discount preview vs the server, across many inputs, including replacement
const cases = [{ type: 'percent', value: 10 }, { type: 'percent', value: 7.5 }, { type: 'percent', value: 33.33 }, { type: 'percent', value: 100 }, { type: 'flat', value: 1 }, { type: 'flat', value: 12345 }, { type: 'flat', value: 99900 }];
let mismatches = 0, checked = 0;
for (const c of cases) {
  const o = await mkOrder(3);
  const prev = previewDiscount({ subtotal: o.subtotal, taxTotal: o.taxTotal, serviceCharge: o.serviceCharge || 0 }, c);
  const res = await call('POST', `/api/v1/orders/${o.id}/discount`, { ...c, reason: 'e2e preview check' });
  if (!prev.valid) { ok(`discount ${JSON.stringify(c)} rejected by both`, res.s >= 400); continue; }
  checked++;
  const exact = res.j?.data?.grandTotal === prev.grandTotal && res.j?.data?.discountTotal === prev.amount;
  if (!exact) { mismatches++; console.log('   mismatch', JSON.stringify(c), 'server', res.s, res.j?.data?.grandTotal, 'preview', prev.grandTotal); }
}
ok(`client preview == server totals for ${checked} discount inputs`, mismatches === 0 && checked > 0, `${mismatches} mismatches`);
// replacement preview (order already discounted) -- allow +-1 paise from base recovery
{
  const o = await mkOrder(3);
  const first = (await call('POST', `/api/v1/orders/${o.id}/discount`, { type: 'percent', value: 10, reason: 'first' })).j.data;
  const prev = previewDiscount({ subtotal: first.subtotal, taxTotal: first.taxTotal, serviceCharge: first.serviceCharge || 0, discount: first.discount }, { type: 'percent', value: 25 });
  const second = (await call('POST', `/api/v1/orders/${o.id}/discount`, { type: 'percent', value: 25, reason: 'second' })).j.data;
  ok('replacement preview within 1 paise of server', Math.abs(prev.grandTotal - second.grandTotal) <= 1, `${prev.grandTotal} vs ${second.grandTotal}`);
}

// --- invoice: void then re-bill with discount
{
  const o = await mkOrder(2);
  const inv = await call('POST', `/api/v1/invoices/checkout/${o.id}`, {});
  const blocked = await call('POST', `/api/v1/orders/${o.id}/discount`, { type: 'flat', value: 100, reason: 'late' });
  ok('discount blocked after billing (409)', blocked.s === 409 && blocked.j.error.code === 'ORDER_ALREADY_INVOICED', blocked.s);
  const v = await call('POST', `/api/v1/invoices/${inv.j.data.id}/void`, { reason: 'wrong discount' });
  ok('void unpaid invoice', v.s === 200 && v.j.data.status === 'voided', v.s);
  const d = await call('POST', `/api/v1/orders/${o.id}/discount`, { type: 'percent', value: 10, reason: 'now' });
  const rb = await call('POST', `/api/v1/invoices/checkout/${o.id}`, { idempotencyKey: 'rebill-' + o.id });
  ok('re-bill carries the discount', rb.s === 201 && rb.j.data.grandTotal === d.j.data.grandTotal && rb.j.data.discountTotal === d.j.data.discountTotal, JSON.stringify(rb.j).slice(0, 120));
  const pay = await call('POST', `/api/v1/invoices/${rb.j.data.id}/payments`, { method: 'cash', amount: rb.j.data.grandTotal });
  ok('pay discounted invoice in full', pay.s === 201, pay.s);
  const v2 = await call('POST', `/api/v1/invoices/${rb.j.data.id}/void`, { reason: 'too late' });
  ok('void refused once paid (409)', v2.s === 409 && v2.j.error.code === 'INVOICE_HAS_PAYMENTS', v2.s);
}

// --- attendance
{
  const ci = await call('POST', '/api/v1/staff/attendance/check-in', { photoUrl: 'https://example.com/s.jpg', location: { address: 'Door' } });
  const co = await call('POST', '/api/v1/staff/attendance/check-out', {});
  const co2 = await call('POST', '/api/v1/staff/attendance/check-out', {});
  ok('check-in then check-out', ci.s === 201 && co.s === 200 && co.j.data.status === 'COMPLETED', `${ci.s}/${co.s}`);
  ok('second check-out is a clean 409', co2.s === 409 && co2.j.error.code === 'NOT_CHECKED_IN', co2.s);
}

// --- realtime through the web proxy + persisted guest request
{
  const got = [];
  const sock = io(W, { extraHeaders: { cookie: jar() }, transports: ['polling'], reconnection: false });
  const connected = await new Promise((res) => { sock.on('connect', () => res(true)); sock.on('connect_error', (e) => { console.log('   connect_error', e.message); res(false); }); setTimeout(() => res(false), 6000); });
  ok('socket.io connects through the web proxy (cookie auth)', connected);
  if (connected) {
    sock.on('notification.created', (p) => got.push(p));
    const joined = await new Promise((res) => sock.emit('join_room', `business:${businessId}:branch:${activeBranchId}:floor`, (a) => res(a)));
    ok('joins its own branch floor room', joined?.success === true, JSON.stringify(joined));
    const bad = await new Promise((res) => sock.emit('join_room', `business:000000000000000000000000:branch:${activeBranchId}:floor`, (a) => res(a)));
    ok('cannot join another business room', bad?.success === false, JSON.stringify(bad));
    const sr = await fetch(`${W}/api/v1/public/table/${table.j.data.id}/service-request`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'water', label: 'Water' }) });
    const srj = await sr.json();
    await new Promise((r2) => setTimeout(r2, 1200));
    ok('guest request persisted + pushed live', sr.status === 201 && srj.data.notificationId && got.some((g) => g.notificationId === srj.data.notificationId), `${sr.status} got=${got.length}`);
    const list = await call('GET', '/api/v1/notifications?status=open');
    ok('history lists it with openCount', list.s === 200 && list.j.meta.openCount >= 1 && list.j.data[0].kind === 'water', JSON.stringify(list.j).slice(0, 140));
    const ack = await call('POST', `/api/v1/notifications/${srj.data.notificationId}/acknowledge`);
    ok('acknowledge', ack.s === 200 && ack.j.data.status === 'acknowledged', ack.s);
  }
  sock.disconnect();
}

// --- hotel through the proxy
{
  const rt = await call('POST', '/api/v1/hotel/room-types', { name: 'Std', code: 'STD', basePriceInPaise: 300000 });
  await call('POST', '/api/v1/hotel/rooms', { roomNumber: '1', floor: '1st Floor', roomTypeId: rt.j.data.id });
  const g = await call('POST', '/api/v1/hotel/guests', { name: 'Test Guest', phone: '9999999999' });
  const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const res = await call('POST', '/api/v1/hotel/reservations', { guestId: g.j.data.id, roomTypeId: rt.j.data.id, checkInDate: d(0), checkOutDate: d(1), adults: 1 });
  ok('hotel reservation via proxy', res.s === 201 && res.j.data.totalAmountInPaise === 300000, res.s);
  const list = await call('GET', '/api/v1/hotel/reservations?page=1&limit=15');
  ok('reservations list returns page meta', list.s === 200 && list.j.meta?.total >= 1 && list.j.meta?.limit === 15, JSON.stringify(list.j.meta));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
