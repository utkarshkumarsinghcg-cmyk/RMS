'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, LogIn, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Panel';
import { api, errorMessage } from '@/lib/api';

const demos = [
  { role: 'Owner', email: 'owner@rms.com' },
  { role: 'Manager', email: 'manager@rms.com' },
  { role: 'Chef', email: 'chef@rms.com' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('owner@rms.com');
  const [password, setPassword] = useState('Password123');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/login', { email: email.trim(), password });
      window.location.assign('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink">
        <LogIn className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <h1 className="mt-5 font-display text-[34px] leading-[1.05] tracking-[-0.03em] text-ink">
        Welcome back.
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
        Sign in to open the house. Your branch and permissions follow you in.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}

        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@yourrestaurant.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          hint={
            <span className="flex items-center justify-between">
              <span>At least 8 characters</span>
              <Link href="/forgot-password" className="text-ink-soft underline decoration-line-strong underline-offset-4 hover:text-ink">
                Forgot?
              </Link>
            </span>
          }
        >
          <div className="relative">
            <Input
              id="password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-1.5 top-1.5 flex h-7 w-8 items-center justify-center rounded text-muted transition-colors hover:bg-bone hover:text-ink"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </Field>

        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Open the house
        </Button>
      </form>

      <div className="mt-7 rounded-xl border border-line bg-bone/40 p-3.5">
        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
          <ShieldCheck className="h-3.5 w-3.5" /> Demo house · one password
        </div>
        <p className="mt-1 text-[11.5px] text-muted">
          Seeded accounts use <span className="mono text-ink-soft">Password123</span>. Pick a seat:
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {demos.map((demo) => (
            <button
              key={demo.email}
              type="button"
              onClick={() => {
                setEmail(demo.email);
                setPassword('Password123');
                setError(null);
              }}
              className={
                'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ' +
                (email === demo.email
                  ? 'border-bottle bg-bottle text-paper'
                  : 'border-line bg-card text-ink-soft hover:border-line-strong')
              }
            >
              {demo.role}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-7 text-center text-[12.5px] text-muted">
        New to Mise?{' '}
        <Link href="/register" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Set a new table
        </Link>
      </p>
    </div>
  );
}
