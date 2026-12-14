/**
 * Client-side PREVIEW of the server's discount maths (apps/api order.discount.service.ts).
 * The server is authoritative; this only drives the "you will charge about…" hint.
 * Money is integer paise throughout.
 */
export interface DiscountableTotals {
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  /** Present when a discount is already applied. */
  discount?: { amount: number } | null;
}

export type DiscountInput = { type: 'percent'; value: number } | { type: 'flat'; value: number };

export function discountAmount(subtotal: number, input: DiscountInput): number {
  return input.type === 'percent' ? Math.round((subtotal * input.value) / 100) : Math.round(input.value);
}

export function previewDiscount(order: DiscountableTotals, input: DiscountInput) {
  const amount = discountAmount(order.subtotal, input);
  if (!Number.isFinite(amount) || amount < 1 || order.subtotal <= 0) return { valid: false as const, amount: 0 };
  if (amount > order.subtotal) return { valid: false as const, amount, tooLarge: true as const };

  // Recover the pre-discount tax/service charge so replacing a discount previews correctly.
  const currentRatio = order.discount ? (order.subtotal - order.discount.amount) / order.subtotal : 1;
  const baseTax = currentRatio > 0 ? Math.round(order.taxTotal / currentRatio) : order.taxTotal;
  const baseSvc = currentRatio > 0 ? Math.round(order.serviceCharge / currentRatio) : order.serviceCharge;

  const ratio = (order.subtotal - amount) / order.subtotal;
  const taxTotal = Math.round(baseTax * ratio);
  const serviceCharge = Math.round(baseSvc * ratio);
  return {
    valid: true as const,
    amount,
    taxTotal,
    serviceCharge,
    grandTotal: order.subtotal - amount + taxTotal + serviceCharge,
    percentOfSubtotal: (amount / order.subtotal) * 100,
  };
}
