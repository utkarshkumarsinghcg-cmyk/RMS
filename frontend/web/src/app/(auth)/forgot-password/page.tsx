'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, MailCheck, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Panel';
import { api, errorMessage } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-sage/40 bg-sage-bg text-[#3D5233]">
          <MailCheck className="h-5 w-5" />
        </div>
        <h1 className="mt-5 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-ink">
          Check the inbox.
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          If an account exists for <span className="text-ink">{email}</span>, a reset link is on its way.
          It expires in one hour.
        </p>
        <div className="mt-6 rounded-xl border border-line bg-bone/50 px-4 py-3.5 text-[12px] leading-relaxed text-muted">
          No email provider is configured in this demo house, so the link may not arrive. Ask an owner
          to reset your password from Staff, or use the seeded demo account.
        </div>
        <div className="mt-6 flex gap-2">
          <Link href="/login" className="flex-1">
            <Button variant="secondary" size="lg" className="w-full">
              <ArrowLeft className="h-4 w-4" /> Back to sign in
            </Button>
          </Link>
          <Button variant="ghost" size="lg" onClick={() => setSent(false)}>
            Try another email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink">
        <KeyRound className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <h1 className="mt-5 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-ink">
        A new key.
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
        Tell us the email on the account and we will send a link to choose a new password.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Email" htmlFor="forgot-email" required>
          <Input
            id="forgot-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@yourrestaurant.com"
            autoComplete="email"
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Send the link
        </Button>
      </form>

      <p className="mt-6 text-center text-[12.5px] text-muted">
        Remembered it?{' '}
        <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </div>
  );
}
