'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Panel';
import { api, errorMessage } from '@/lib/api';

export default function AcceptInvitePage() {
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      await api.post('/auth/accept-invite', {
        token: token.trim(),
        password,
        name: name.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      window.location.assign('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink">
        <UserPlus className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <h1 className="mt-5 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-ink">
        You have a seat.
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
        Your manager saved you a place on the team. Accept the invite to set your password and step
        onto the floor.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Invite token" htmlFor="invite-token" hint="Usually filled from your invite link" required>
          <Input
            id="invite-token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste your invite token"
            autoComplete="off"
            required
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Your name" htmlFor="invite-name">
            <Input
              id="invite-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sara Connor"
              autoComplete="name"
              minLength={2}
            />
          </Field>
          <Field label="Phone" htmlFor="invite-phone" hint="Optional">
            <Input
              id="invite-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              autoComplete="tel"
            />
          </Field>
        </div>
        <Field label="Password" htmlFor="invite-password" hint="At least 8 characters" required>
          <Input
            id="invite-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choose a password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Field label="Repeat password" htmlFor="invite-confirm" required>
          <Input
            id="invite-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Repeat the password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Take the seat <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <div className="mt-6 rounded-lg border border-line bg-bone/40 px-3.5 py-3 text-[11.5px] leading-relaxed text-muted">
        Invites expire. If yours has lapsed, ask an owner or manager to send a fresh one from Staff.
      </div>
      <p className="mt-5 text-center text-[12.5px] text-muted">
        Not expecting this?{' '}
        <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Sign in instead
        </Link>
      </p>
    </div>
  );
}
