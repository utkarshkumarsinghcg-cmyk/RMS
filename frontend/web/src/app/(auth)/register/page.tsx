'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bike,
  Coffee,
  Store,
  UtensilsCrossed,
  Check,
} from 'lucide-react';
import { RestaurantUsagePresets, SupportedCurrencies } from '@rms/constants';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Panel';
import { api, errorMessage } from '@/lib/api';
import type { RestaurantUsageType } from '@rms/constants';

const presetOrder: RestaurantUsageType[] = ['dine_in', 'qsr', 'cafe', 'cloud_kitchen', 'hotel_restaurant'];

const presetIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  dine_in: UtensilsCrossed,
  qsr: Store,
  cafe: Coffee,
  cloud_kitchen: Bike,
  hotel_restaurant: BedDouble,
};

export default function RegisterPage() {
  const timezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  }, []);

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [usageType, setUsageType] = useState<RestaurantUsageType>('dine_in');
  const [currency, setCurrency] = useState('INR');
  const [tagline, setTagline] = useState('');
  const [branchName, setBranchName] = useState('Main branch');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preset = RestaurantUsagePresets[usageType];

  const goStep2 = (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/register', {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        businessName: businessName.trim(),
        usageType,
        currency,
        timezone,
        tagline: tagline.trim() || undefined,
        branchName: branchName.trim() || undefined,
        branchAddress: branchAddress.trim() || undefined,
        branchPhone: branchPhone.trim() || undefined,
      });
      window.location.assign('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
      setStep(2);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted">SETUP · {step} OF 2</p>
          <h1 className="mt-2 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-ink">
            {step === 1 ? 'Take your seat.' : 'Set the house.'}
          </h1>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden>
          {[1, 2].map((n) => (
            <span
              key={n}
              className={
                'h-1.5 rounded-full transition-all ' +
                (n <= step ? 'w-7 bg-bottle' : 'w-3 bg-line')
              }
            />
          ))}
        </div>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        {step === 1
          ? 'Your login, then the kind of place you run. You can change every detail later.'
          : 'Name the place and its first branch. Mise creates the right modules, stations, and menus.'}
      </p>

      {error && <Notice tone="danger" className="mt-4">{error}</Notice>}

      {step === 1 ? (
        <form onSubmit={goStep2} className="mt-6 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your name" htmlFor="reg-name" required>
              <Input
                id="reg-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Asha Menon"
                autoComplete="name"
                minLength={2}
                required
              />
            </Field>
            <Field label="Phone" htmlFor="reg-phone" hint="Optional">
              <Input
                id="reg-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="tel"
              />
            </Field>
          </div>
          <Field label="Work email" htmlFor="reg-email" required>
            <Input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourrestaurant.com"
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Password" htmlFor="reg-password" hint="At least 8 characters" required>
            <Input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Choose a password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </Field>

          <div className="rounded-lg border border-line bg-bone/40 px-3.5 py-3 text-[11.5px] leading-relaxed text-muted">
            Every path is permission-shaped: a waiter sees tables, a chef sees the pass, an owner sees
            the whole house. You can invite the rest after setup.
          </div>

          <Button type="submit" size="lg" className="w-full">
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Business name" htmlFor="reg-business" required>
            <Input
              id="reg-business"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="The Grand, Indiranagar"
              minLength={2}
              required
            />
          </Field>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-medium text-ink-soft">What kind of place?</span>
              <span className="text-[11px] text-muted">Preset</span>
            </div>
            <div className="grid gap-1.5">
              {presetOrder.map((key) => {
                const p = RestaurantUsagePresets[key];
                const Icon = presetIcons[key] || UtensilsCrossed;
                const active = usageType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setUsageType(key)}
                    className={
                      'flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ' +
                      (active
                        ? 'border-bottle bg-bottle text-paper'
                        : 'border-line bg-card text-ink hover:border-line-strong')
                    }
                  >
                    <Icon className={'mt-0.5 h-4 w-4 shrink-0 ' + (active ? 'text-saffron' : 'text-muted')} />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-medium leading-tight">{p.label}</span>
                      <span className={'mt-0.5 block text-[11px] leading-snug ' + (active ? 'text-paper/60' : 'text-muted')}>
                        {p.description}
                      </span>
                    </span>
                    {active && <Check className="ml-auto mt-0.5 h-3.5 w-3.5 shrink-0 text-saffron" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Currency" htmlFor="reg-currency">
              <Select id="reg-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {SupportedCurrencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tagline" htmlFor="reg-tagline" hint="Optional">
              <Input
                id="reg-tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="A neighbourhood table"
                maxLength={120}
              />
            </Field>
          </div>

          <div className="rounded-xl border border-line bg-card p-3.5">
            <div className="text-[11.5px] font-medium text-ink">First branch</div>
            <div className="mt-2.5 space-y-3">
              <Field label="Branch name" htmlFor="reg-branch">
                <Input
                  id="reg-branch"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Indiranagar"
                  minLength={2}
                />
              </Field>
              <Field label="Address" htmlFor="reg-branch-address">
                <Input
                  id="reg-branch-address"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  placeholder="12th Main, Indiranagar, Bengaluru"
                  minLength={3}
                />
              </Field>
              <Field label="Branch phone" htmlFor="reg-branch-phone">
                <Input
                  id="reg-branch-phone"
                  value={branchPhone}
                  onChange={(e) => setBranchPhone(e.target.value)}
                  placeholder="+91 80 4123 4567"
                  minLength={5}
                />
              </Field>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              Preset will enable {preset.features.qrOrdering ? 'QR ordering, ' : ''}
              {preset.features.kitchenDisplay ? 'kitchen display, ' : ''}
              {preset.features.reservations ? 'hotel reservations, ' : ''}
              and {preset.kitchenStations.length} kitchen stations.
            </p>
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="lg" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button type="submit" size="lg" className="flex-1" loading={loading}>
              Open Mise
            </Button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-[12.5px] text-muted">
        Already have a key?{' '}
        <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </div>
  );
}
