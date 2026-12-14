import { describe, it, expect } from 'vitest';
import { rupeesToPaise, paiseToRupeeText } from '../api';
import { previewDiscount, discountAmount } from '../discount';
import { timeAgo, formatDuration } from '../time';
import { fieldErrors } from '../forms';
import { ApiClientError } from '../api';

describe('money text <-> paise', () => {
  it('parses rupee text exactly, with no float drift', () => {
    expect(rupeesToPaise('4500')).toBe(450000);
    expect(rupeesToPaise('4500.5')).toBe(450050);
    expect(rupeesToPaise('0.07')).toBe(7);
    expect(rupeesToPaise('19.99')).toBe(1999); // 19.99*100 === 1998.9999999999998 in floats
    expect(rupeesToPaise('1,25,000')).toBe(12500000);
    expect(rupeesToPaise(' 10 ')).toBe(1000);
  });
  it('rejects anything that is not a plain amount', () => {
    for (const bad of ['', 'abc', '-5', '1.234', '1e3', '₹5', '.5', '5.']) expect(rupeesToPaise(bad)).toBeNull();
  });
  it('round-trips', () => {
    for (const p of [0, 1, 99, 100, 101, 450000, 450050, 12345678]) expect(rupeesToPaise(paiseToRupeeText(p))).toBe(p);
    expect(paiseToRupeeText(450000)).toBe('4500');
    expect(paiseToRupeeText(450050)).toBe('4500.50');
  });
});

describe('discount preview (mirrors the server rule)', () => {
  const order = { subtotal: 60000, taxTotal: 3000, serviceCharge: 0 };
  it('computes percent and flat amounts in whole paise', () => {
    expect(discountAmount(60000, { type: 'percent', value: 10 })).toBe(6000);
    expect(discountAmount(60000, { type: 'percent', value: 7.5 })).toBe(4500);
    expect(discountAmount(333, { type: 'percent', value: 10 })).toBe(33);
    expect(discountAmount(60000, { type: 'flat', value: 2500 })).toBe(2500);
  });
  it('keeps grand = subtotal - discount + tax + service and scales tax down', () => {
    const p = previewDiscount({ ...order, serviceCharge: 1500 }, { type: 'percent', value: 20 });
    expect(p.valid).toBe(true);
    if (!p.valid) return;
    expect(p.amount).toBe(12000);
    expect(p.grandTotal).toBe(60000 - 12000 + p.taxTotal! + p.serviceCharge!);
    expect(p.taxTotal).toBeLessThan(3000);
  });
  it('a 100% discount zeroes tax and total (comp)', () => {
    const p = previewDiscount(order, { type: 'percent', value: 100 });
    expect(p.valid && p.grandTotal).toBe(0);
    expect(p.valid && p.taxTotal).toBe(0);
  });
  it('flags a discount larger than the subtotal, and sub-paise amounts', () => {
    expect(previewDiscount(order, { type: 'flat', value: 60001 })).toMatchObject({ valid: false, tooLarge: true });
    // 0.01% of ₹1.00 is 0.01 paise, which rounds to 0 and is rejected (the server rounds the same way)
    expect(previewDiscount({ subtotal: 100, taxTotal: 5, serviceCharge: 0 }, { type: 'percent', value: 0.01 }).valid).toBe(false);
    expect(previewDiscount(order, { type: 'percent', value: 0.001 }).valid).toBe(true); // 0.6 paise rounds up to 1
    expect(previewDiscount(order, { type: 'flat', value: 0 }).valid).toBe(false);
    expect(previewDiscount(order, { type: 'flat', value: NaN }).valid).toBe(false);
  });
  it('replacing an existing discount previews from the pre-discount base', () => {
    // order already carries a 10% discount: tax 3000 -> 2700
    const already = { subtotal: 60000, taxTotal: 2700, serviceCharge: 0, discount: { amount: 6000 } };
    const fresh = previewDiscount(order, { type: 'percent', value: 20 });
    const replaced = previewDiscount(already, { type: 'percent', value: 20 });
    expect(replaced.valid && fresh.valid && replaced.grandTotal).toBe(fresh.valid ? fresh.grandTotal : -1);
  });
});

describe('time helpers', () => {
  const now = Date.parse('2026-12-12T10:00:00Z');
  it('timeAgo', () => {
    expect(timeAgo('2026-12-12T09:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-12-12T09:57:00Z', now)).toBe('3 min ago');
    expect(timeAgo('2026-12-12T07:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-10T10:00:00Z', now)).toBe('2 d ago');
    expect(timeAgo('2026-12-12T10:05:00Z', now)).toBe('just now'); // clock skew never goes negative
  });
  it('formatDuration', () => {
    expect(formatDuration('2026-12-12T09:18:00Z', undefined, now)).toBe('42m');
    expect(formatDuration('2026-12-12T07:55:00Z', '2026-12-12T10:00:00Z')).toBe('2h 05m');
  });
});

describe('fieldErrors', () => {
  it('maps API validation details to fields, first message wins', () => {
    const err = new ApiClientError(400, 'VALIDATION_ERROR', 'bad', [
      { field: 'phone', message: 'too short' },
      { field: 'phone', message: 'second' },
      { field: 'name', message: 'required' },
    ]);
    expect(fieldErrors(err)).toEqual({ phone: 'too short', name: 'required' });
    expect(fieldErrors(new Error('x'))).toEqual({});
  });
});
