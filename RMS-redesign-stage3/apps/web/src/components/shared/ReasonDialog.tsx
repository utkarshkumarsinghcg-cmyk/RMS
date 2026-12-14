'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';

export interface ReasonDialogProps {
  isOpen: boolean;
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  /** `danger` for destructive actions (void, cancel, remove). */
  tone?: 'primary' | 'danger';
  minLength?: number;
  busy?: boolean;
  /** Server-side error to show under the field (e.g. DISCOUNT_APPROVAL_REQUIRED). */
  error?: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  /** Extra form content rendered above the reason field. */
  children?: React.ReactNode;
}

/**
 * Confirmation that requires a written reason. The backend demands one for voids, refunds,
 * cancellations, discounts and role changes (it ends up in the audit log), so the UI collects
 * it up front instead of failing after the click.
 */
export function ReasonDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  minLength = 3,
  busy = false,
  error,
  onClose,
  onConfirm,
  children,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setTouched(false);
    }
  }, [isOpen]);

  const trimmed = reason.trim();
  const tooShort = trimmed.length < minLength;

  const submit = () => {
    setTouched(true);
    if (!tooShort) onConfirm(trimmed);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={busy ? () => undefined : onClose}
      title={title}
      description={description}
      maxWidth="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Keep as is
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={submit} isLoading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        <Textarea
          label="Reason"
          required
          rows={3}
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          helperText="Recorded in the audit log with your name."
          error={error || (touched && tooShort ? `Enter at least ${minLength} characters` : undefined)}
        />
      </div>
    </Modal>
  );
}
