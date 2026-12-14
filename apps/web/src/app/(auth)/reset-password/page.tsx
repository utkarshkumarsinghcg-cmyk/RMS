'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Panel';
import { api, errorMessage } from '@/lib/api';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('token');
    if (fromUrl) setToken(fromUrl);
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/reset-password', { token: token.trim(), newPassword: password });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-sage/40 bg-sage-bg text-[#3D5233]">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <h1 className="mt-5 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-ink">
          Key changed.
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          Your new password is ready. Sign in and the house is exactly where you left it.
        </p>
        <Link href="/login" className="mt-6 block">
          <Button size="lg" className="w-full">
            Sign in
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink">
        <KeyRound className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <h1 className="mt-5 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-ink">
        Choose a new key.
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
        Paste the token from your reset link if it is not already filled in, then pick a password.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Reset token" htmlFor="reset-token" required>
          <Input
            id="reset-token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste the token from the link"
            autoComplete="off"
            required
          />
        </Field>
        <Field label="New password" htmlFor="reset-password" hint="At least 8 characters" required>
          <Input
            id="reset-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Field label="Repeat password" htmlFor="reset-confirm" required>
          <Input
            id="reset-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Repeat the new password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Change password
        </Button>
      </form>

      <p className="mt-6 text-center text-[12.5px] text-muted">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-ink-soft">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      </p>
    </div>
  );
}
