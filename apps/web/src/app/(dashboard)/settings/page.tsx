'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Building, Percent, Save, RefreshCw } from 'lucide-react';

export default function SettingsPage() {
  const { refreshSession } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [gstin, setGstin] = useState('');
  const [taxRatePercent, setTaxRatePercent] = useState('5');
  const [serviceChargePercent, setServiceChargePercent] = useState('0');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const biz = await apiFetch<any>('/businesses/current');
      setName(biz.name || '');
      setTimezone(biz.timezone || 'Asia/Kolkata');
      setGstin(biz.taxSettings?.gstin || '');
      setTaxRatePercent(String(biz.taxSettings?.taxRatePercent ?? 5));
      setServiceChargePercent(String(biz.taxSettings?.serviceChargePercent ?? 0));
    } catch (err: any) {
      setError(err?.message || 'Unable to load business settings');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await apiFetch('/businesses/current', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          timezone: timezone.trim(),
          taxSettings: {
            taxRatePercent: Number(taxRatePercent) || 0,
            serviceChargePercent: Number(serviceChargePercent) || 0,
            ...(gstin.trim() ? { gstin: gstin.trim() } : {}),
          },
        }),
      });
      await refreshSession();
      toast({
        type: 'success',
        title: 'Settings Saved',
        message: 'Business profile and tax configuration updated.',
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Save Failed',
        message: err?.message || 'Unable to save settings',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Business &amp; Branch Settings</h1>
          <p className="text-sm text-slate-500">
            Configure business profile, GST/service tax percentages, and localization.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadSettings} disabled={isLoading}>
          <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
          Reload
        </Button>
      </div>

      {error ? (
        <ErrorState title="Could not load settings" message={error} onRetry={loadSettings} />
      ) : (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
              <Building className="w-4 h-4 text-brand-600" />
              General Profile
            </h2>
            <p className="text-xs text-slate-500">Tenant identity &amp; regional settings.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Business Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input label="Currency" value="INR (₹)" disabled helperText="Integer paise accounting" />
            <Input label="Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
            <Input label="GSTIN / Tax ID" value={gstin} onChange={(e) => setGstin(e.target.value)} />
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
              <Percent className="w-4 h-4 text-brand-600" />
              Tax &amp; Service Charge Settings
            </h2>
            <p className="text-xs text-slate-500">Applied server-side on order placement and invoices.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="GST / VAT Rate (%)"
              type="number"
              min="0"
              max="30"
              step="0.5"
              value={taxRatePercent}
              onChange={(e) => setTaxRatePercent(e.target.value)}
            />
            <Input
              label="Service Charge (%)"
              type="number"
              min="0"
              max="20"
              step="0.5"
              value={serviceChargePercent}
              onChange={(e) => setServiceChargePercent(e.target.value)}
            />
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            <Button type="submit" variant="primary" isLoading={isSaving}>
              <Save className="w-4 h-4 mr-1.5" />
              Save Settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
