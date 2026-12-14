'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Lock, User, Phone, CheckCircle, AlertCircle } from 'lucide-react';

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError('Invite token is missing from the URL.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/auth/accept-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          token,
          password,
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to accept invitation');
      }
      setIsSuccess(true);
      setTimeout(() => router.push('/dashboard'), 900);
    } catch (err: any) {
      setError(err?.message || 'Invite activation failed');
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="text-center space-y-4 py-2">
        <div className="w-12 h-12 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Account Activated</h2>
        <p className="text-xs text-slate-500">Redirecting you to your branch workspace...</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Activate Staff Account</h2>
        <p className="text-xs text-slate-500 mt-0.5">Set a strong password to accept your branch invitation.</p>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Input label="Display Name (optional)" value={name} onChange={(e) => setName(e.target.value)} leftIcon={<User className="w-4 h-4" />} />
      <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} leftIcon={<Phone className="w-4 h-4" />} />
      <Input label="New Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} leftIcon={<Lock className="w-4 h-4" />} required minLength={8} />
      <Input label="Confirm Password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} leftIcon={<Lock className="w-4 h-4" />} required minLength={8} />

      <Button type="submit" variant="primary" className="w-full" isLoading={isLoading}>
        Activate &amp; Sign In
      </Button>

      <div className="text-center pt-1">
        <Link href="/login" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
          Already activated? Sign in
        </Link>
      </div>
    </form>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="text-xs text-slate-500 text-center py-4">Loading invitation...</div>}>
      <AcceptInviteForm />
    </Suspense>
  );
}
