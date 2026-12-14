'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  RestaurantUsageType,
  RestaurantUsagePresets,
  SupportedCurrencies,
} from '@rms/constants';
import { Store, User, Mail, Lock, Phone, MapPin, AlertCircle } from 'lucide-react';

export default function RegisterRestaurantPage() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  const [businessName, setBusinessName] = useState('');
  const [tagline, setTagline] = useState('');
  const [usageType, setUsageType] = useState<RestaurantUsageType>(RestaurantUsageType.DINE_IN);
  const [currency, setCurrency] = useState<string>('INR');
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata');

  const [branchName, setBranchName] = useState('Main Branch');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
          businessName: businessName.trim(),
          tagline: tagline.trim() || undefined,
          usageType,
          currency,
          timezone: timezone.trim(),
          branchName: branchName.trim() || 'Main Branch',
          branchAddress: branchAddress.trim() || 'Main Street',
          branchPhone: branchPhone.trim() || phone.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || 'Registration failed');
      }

      router.push('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Unable to create restaurant account');
    } finally {
      setIsLoading(false);
    }
  };

  const selectedPreset = RestaurantUsagePresets[usageType];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Launch Your Restaurant Workspace</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Create your own isolated tenant, configure stations &amp; menu, and invite your staff.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">1. Owner Account</div>
        <Input
          label="Owner Full Name"
          placeholder="e.g. Aarav Patel"
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftIcon={<User className="w-4 h-4" />}
          required
        />
        <Input
          label="Work Email"
          type="email"
          placeholder="owner@mybistro.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
          required
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Password (min 8 chars)"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
            minLength={8}
            required
          />
          <Input
            label="Phone"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            leftIcon={<Phone className="w-4 h-4" />}
          />
        </div>
      </div>

      <div className="space-y-3 pt-3 border-t border-slate-100">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">2. Business &amp; Usage Setup</div>
        <Input
          label="Restaurant / Café Name"
          placeholder="e.g. Spice Garden Kitchen"
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          leftIcon={<Store className="w-4 h-4" />}
          required
        />
        <Input
          label="Short Tagline (shown on menu & QR)"
          placeholder="e.g. Authentic Wood-Fired Kitchen"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
        />

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Business Type / Usage Preset</label>
          <select
            value={usageType}
            onChange={(e) => setUsageType(e.target.value as RestaurantUsageType)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {(Object.keys(RestaurantUsagePresets) as RestaurantUsageType[]).map((key) => (
              <option key={key} value={key}>
                {RestaurantUsagePresets[key].label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">{selectedPreset.description}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {SupportedCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-3 pt-3 border-t border-slate-100">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">3. First Outlet / Branch</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Branch Name"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            required
          />
          <Input
            label="Branch Phone"
            placeholder="Outlet contact number"
            value={branchPhone}
            onChange={(e) => setBranchPhone(e.target.value)}
          />
        </div>
        <Input
          label="Outlet Address"
          placeholder="12 High Street, City"
          value={branchAddress}
          onChange={(e) => setBranchAddress(e.target.value)}
          leftIcon={<MapPin className="w-4 h-4" />}
          required
        />
      </div>

      <Button type="submit" variant="primary" className="w-full" isLoading={isLoading}>
        Create Restaurant &amp; Launch Dashboard
      </Button>

      <div className="pt-2 text-center text-xs text-slate-600">
        Already have an account?{' '}
        <Link href="/login" className="font-bold text-brand-600 hover:text-brand-700">
          Sign in instead
        </Link>
      </div>
    </form>
  );
}
