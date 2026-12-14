'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiFetch, ApiClientError, paiseToRupeeText, rupeesToPaise } from '@/lib/api';
import { previewDiscount } from '@/lib/discount';
import { useAuth } from '@/context/AuthContext';
import { Modal } from '@/components/ui/Modal';
import { Button, cn } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';

export interface DiscountOrder {
  id: string;
  orderNumber: string;
  subtotal: number;
  taxTotal: number;
  serviceCharge?: number;
  grandTotal: number;
  discountTotal?: number;
  discount?: { type: 'percent' | 'flat'; value: number; amount: number; reason: string } | null;
}

export function OrderDiscountDialog({
  order,
  onClose,
  onChanged,
}: {
  order: DiscountOrder | null;
  onClose: () => void;
  onChanged: (updated: unknown) => void;
}) {
  const { formatMoney } = useAuth();
  const { toast } = useToast();
  const [type, setType] = useState<'percent' | 'flat'>('percent');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setTouched(false);
    setServerError(null);
    setReason('');
    if (order.discount) {
      setType(order.discount.type);
      setValue(order.discount.type === 'flat' ? paiseToRupeeText(order.discount.value) : String(order.discount.value));
    } else {
      setType('percent');
      setValue('');
    }
  }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const parsed = useMemo(() => {
    if (type === 'percent') {
      const n = Number(value);
      const ok = value.trim() !== '' && Number.isFinite(n) && n > 0 && n <= 100 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-9;
      return ok ? { type: 'percent' as const, value: n } : null;
    }
    const paise = rupeesToPaise(value);
    return paise && paise > 0 ? { type: 'flat' as const, value: paise } : null;
  }, [type, value]);

  const preview = useMemo(
    () => (order && parsed ? previewDiscount({ subtotal: order.subtotal, taxTotal: order.taxTotal, serviceCharge: order.serviceCharge || 0, discount: order.discount }, parsed) : null),
    [order, parsed]
  );

  const mutate = useMutation({
    mutationFn: (action: 'apply' | 'remove') =>
      action === 'apply'
        ? apiFetch(`/orders/${order!.id}/discount`, { method: 'POST', body: JSON.stringify({ ...parsed, reason: reason.trim() }) })
        : apiFetch(`/orders/${order!.id}/discount/remove`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) }),
    onSuccess: (updated, action) => {
      toast({ type: 'success', title: action === 'apply' ? 'Discount applied' : 'Discount removed', message: order!.orderNumber });
      onChanged(updated);
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        // Friendly wording for the cases a cashier will actually hit.
        const friendly: Record<string, string> = {
          DISCOUNT_APPROVAL_REQUIRED: err.message + '. Ask a manager to apply this one.',
          ORDER_ALREADY_INVOICED: 'This order has already been billed. A manager can void the invoice first, then change the discount.',
          ORDER_CONFLICT: 'This order just changed. Close this and try again.',
        };
        setServerError(friendly[err.code] || err.message);
      } else setServerError('Could not save the discount. Please try again.');
    },
  });

  const reasonOk = reason.trim().length >= 3;
  const submit = (action: 'apply' | 'remove') => {
    setTouched(true);
    setServerError(null);
    if (!reasonOk) return;
    if (action === 'apply' && !parsed) return;
    mutate.mutate(action);
  };

  const valueError = touched && !parsed ? (type === 'percent' ? 'Enter a percentage between 0 and 100 (up to 2 decimals)' : 'Enter an amount like 150 or 150.50') : undefined;
  const hasDiscount = !!order?.discount;

  return (
    <Modal
      isOpen={!!order}
      onClose={() => !mutate.isPending && onClose()}
      title={`${hasDiscount ? 'Change discount' : 'Discount'} · ${order?.orderNumber ?? ''}`}
      description="Comes off the subtotal; GST and service charge adjust with it."
      maxWidth="md"
      footer={
        <>
          {hasDiscount && (
            <Button variant="outline" className="mr-auto text-red-700" onClick={() => submit('remove')} isLoading={mutate.isPending && mutate.variables === 'remove'} disabled={mutate.isPending}>
              Remove discount
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={mutate.isPending}>Cancel</Button>
          <Button onClick={() => submit('apply')} isLoading={mutate.isPending && mutate.variables === 'apply'} disabled={mutate.isPending}>
            {hasDiscount ? 'Update discount' : 'Apply discount'}
          </Button>
        </>
      }
    >
      {order && (
        <div className="space-y-4">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-sm" role="radiogroup" aria-label="Discount type">
            {([['percent', 'Percent %'], ['flat', 'Amount ₹']] as const).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => { setType(k); setValue(''); }} className={cn('rounded-md px-3 py-1.5 font-medium', type === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>
                {label}
              </button>
            ))}
          </div>

          <Input label={type === 'percent' ? 'Percentage' : 'Amount (₹)'} required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} error={valueError} placeholder={type === 'percent' ? '10' : '150'} />

          <dl className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm" aria-live="polite">
            <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd className="num">{formatMoney(order.subtotal)}</dd></div>
            {preview?.valid ? (
              <>
                <div className="flex justify-between"><dt className="text-slate-600">Discount ({preview.percentOfSubtotal.toFixed(1)}%)</dt><dd className="num text-emerald-800">− {formatMoney(preview.amount)}</dd></div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold"><dt>New total (est.)</dt><dd className="num">{formatMoney(preview.grandTotal)}</dd></div>
                <p className="text-xs text-slate-600">Was {formatMoney(order.grandTotal)}. The server calculates the final amount.</p>
              </>
            ) : preview && !preview.valid && 'tooLarge' in preview ? (
              <p className="text-sm font-medium text-red-700">The discount can't be more than the subtotal.</p>
            ) : (
              <div className="flex justify-between font-semibold"><dt>Current total</dt><dd className="num">{formatMoney(order.grandTotal)}</dd></div>
            )}
          </dl>

          {hasDiscount && order.discount && (
            <p className="text-xs text-slate-700">Current discount: {formatMoney(order.discount.amount)} — “{order.discount.reason}”.</p>
          )}

          <Textarea label="Reason" required rows={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} helperText="Recorded in the audit log with your name." error={touched && !reasonOk ? 'Enter at least 3 characters' : undefined} />

          {serverError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800">{serverError}</p>}
        </div>
      )}
    </Modal>
  );
}
