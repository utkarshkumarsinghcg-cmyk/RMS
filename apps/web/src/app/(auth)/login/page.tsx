'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Mail, Lock, AlertCircle } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'include',
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || 'Invalid email or password');
      }

      const nextParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next')
          : null;
      const safeTarget =
        nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')
          ? nextParam
          : '/dashboard';
      router.push(safeTarget);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Sign in to your account</h2>
        <p className="text-xs text-slate-500 mt-0.5">Enter your staff email and password</p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Input
        label="Email Address"
        type="email"
        placeholder="staff@restaurant.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        leftIcon={<Mail className="w-4 h-4" />}
        required
      />

      <Input
        label="Password"
        type="password"
        placeholder="••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        leftIcon={<Lock className="w-4 h-4" />}
        required
      />

      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-2 cursor-pointer text-slate-600">
          <input type="checkbox" className="rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
          <span>Remember me</span>
        </label>
        <Link href="/forgot-password" className="font-semibold text-brand-600 hover:text-brand-700">
          Forgot password?
        </Link>
      </div>

      <Button type="submit" variant="primary" className="w-full" isLoading={isLoading}>
        Sign In
      </Button>

      <div className="pt-3 border-t border-slate-100 text-center space-y-2">
        <p className="text-xs text-slate-600">
          Setting up a new restaurant, café, or cloud kitchen?{' '}
          <Link href="/register" className="font-bold text-brand-600 hover:text-brand-700">
            Create Your Restaurant Account
          </Link>
        </p>
        <p className="text-[11px] text-slate-400">
          Seeded Demo Owner: <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700">owner@rms.dev</code>
        </p>
      </div>
    </form>
  );
}
