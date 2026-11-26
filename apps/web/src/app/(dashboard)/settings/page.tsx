'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Building, Percent, Clock, Save } from 'lucide-react';

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Business & Branch Settings</h1>
        <p className="text-sm text-slate-500">Configure tax rates, currency, operating hours, and enabled modules.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
            <Building className="w-4 h-4 text-brand-600" />
            General Profile
          </h2>
          <p className="text-xs text-slate-500">Business identity and localization preferences.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Business Name" defaultValue="Grand Palm Hospitality" />
          <Input label="Currency" defaultValue="INR (₹)" disabled helperText="Integer paise system" />
          <Input label="Timezone" defaultValue="Asia/Kolkata" />
          <Input label="GSTIN / Tax ID" defaultValue="27AAAAA0000A1Z5" />
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
            <Percent className="w-4 h-4 text-brand-600" />
            Tax & Service Charge Settings
          </h2>
          <p className="text-xs text-slate-500">Applied automatically by the backend pricing engine.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="GST / VAT Rate (%)" defaultValue="5" />
          <Input label="Service Charge (%)" defaultValue="0" />
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <Button variant="primary">
            <Save className="w-4 h-4 mr-1.5" />
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
