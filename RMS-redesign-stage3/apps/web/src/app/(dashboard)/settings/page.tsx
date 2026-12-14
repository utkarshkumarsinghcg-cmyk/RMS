'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  RestaurantUsageType,
  RestaurantUsagePresets,
  SupportedCurrencies,
  DefaultKitchenStations,
} from '@rms/constants';
import {
  Building,
  Percent,
  Save,
  RefreshCw,
  Palette,
  Sliders,
  ChefHat,
  Plus,
  Trash2,
  MapPin,
  Edit2,
} from 'lucide-react';

interface StationDraft {
  id: string;
  label: string;
}

interface BranchRow {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  isActive?: boolean;
}

export default function SettingsPage() {
  const { refreshSession, activeBranch, switchBranch } = useAuth();
  const { toast } = useToast();

  // Business config state
  const [name, setName] = useState('');
  const [usageType, setUsageType] = useState<RestaurantUsageType>(RestaurantUsageType.DINE_IN);
  const [currency, setCurrency] = useState('INR');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [gstin, setGstin] = useState('');
  const [taxRatePercent, setTaxRatePercent] = useState('5');
  const [serviceChargePercent, setServiceChargePercent] = useState('0');

  // Branding
  const [tagline, setTagline] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#4f46e5');
  const [receiptFooter, setReceiptFooter] = useState('');

  // Modules & Features
  const [modules, setModules] = useState({ restaurant: true, hotel: false, cafe: false });
  const [features, setFeatures] = useState({
    dineIn: true,
    qsr: true,
    qrOrdering: true,
    kitchenDisplay: true,
    reservations: false,
    reports: true,
  });

  // Kitchen Stations
  const [kitchenStations, setKitchenStations] = useState<StationDraft[]>(
    DefaultKitchenStations.map((s) => ({ ...s }))
  );
  const [newStationLabel, setNewStationLabel] = useState('');

  // Branches
  const [branchList, setBranchList] = useState<BranchRow[]>([]);
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchRow | null>(null);
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [isSavingBranch, setIsSavingBranch] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [biz, brs] = await Promise.all([
        apiFetch<any>('/businesses/current'),
        apiFetch<BranchRow[]>('/branches').catch(() => []),
      ]);
      setName(biz.name || '');
      setUsageType(biz.usageType || RestaurantUsageType.DINE_IN);
      setCurrency(biz.currency || 'INR');
      setTimezone(biz.timezone || 'Asia/Kolkata');
      setGstin(biz.taxSettings?.gstin || '');
      setTaxRatePercent(String(biz.taxSettings?.taxRatePercent ?? 5));
      setServiceChargePercent(String(biz.taxSettings?.serviceChargePercent ?? 0));

      setTagline(biz.branding?.tagline || '');
      setLogoUrl(biz.branding?.logoUrl || '');
      setPrimaryColor(biz.branding?.primaryColor || '#4f46e5');
      setReceiptFooter(biz.branding?.receiptFooter || '');

      if (biz.modules) {
        setModules({
          restaurant: Boolean(biz.modules.restaurant ?? true),
          hotel: Boolean(biz.modules.hotel ?? false),
          cafe: Boolean(biz.modules.cafe ?? false),
        });
      }
      if (biz.features) {
        setFeatures({
          dineIn: biz.features.dineIn !== false,
          qsr: biz.features.qsr !== false,
          qrOrdering: biz.features.qrOrdering !== false,
          kitchenDisplay: biz.features.kitchenDisplay !== false,
          reservations: Boolean(biz.features.reservations),
          reports: biz.features.reports !== false,
        });
      }
      if (Array.isArray(biz.kitchenStations) && biz.kitchenStations.length > 0) {
        setKitchenStations(biz.kitchenStations);
      }

      setBranchList(Array.isArray(brs) ? brs : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load business settings');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const applyUsagePreset = (nextType: RestaurantUsageType) => {
    setUsageType(nextType);
    const preset = RestaurantUsagePresets[nextType];
    if (!preset) return;
    setModules({ ...preset.modules });
    setFeatures({ ...preset.features });
    setKitchenStations(preset.kitchenStations.map((s) => ({ ...s })));
    toast({
      type: 'info',
      title: `Preset Selected: ${preset.label}`,
      message: 'Recommended modules & kitchen stations applied. Click Save Customization to persist.',
    });
  };

  const addKitchenStation = () => {
    const label = newStationLabel.trim();
    if (!label) return;
    const id = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28);
    if (!id || id.length < 2) {
      toast({ type: 'error', title: 'Invalid Station Name', message: 'Use at least 2 letters or digits.' });
      return;
    }
    if (kitchenStations.some((s) => s.id === id)) {
      toast({ type: 'error', title: 'Duplicate Station', message: `Station '${id}' already exists.` });
      return;
    }
    setKitchenStations((prev) => [...prev, { id, label }]);
    setNewStationLabel('');
  };

  const removeKitchenStation = (id: string) => {
    if (kitchenStations.length <= 1) {
      toast({ type: 'error', title: 'Minimum 1 Station Required', message: 'At least one preparation station is required.' });
      return;
    }
    setKitchenStations((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await apiFetch('/businesses/current', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          usageType,
          currency,
          timezone: timezone.trim(),
          taxSettings: {
            taxRatePercent: Number(taxRatePercent) || 0,
            serviceChargePercent: Number(serviceChargePercent) || 0,
            ...(gstin.trim() ? { gstin: gstin.trim() } : {}),
          },
          branding: {
            tagline: tagline.trim(),
            logoUrl: logoUrl.trim(),
            primaryColor: /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#4f46e5',
            receiptFooter: receiptFooter.trim(),
          },
          modules,
          features,
          kitchenStations: kitchenStations.filter((s) => s.id && s.label.trim()),
        }),
      });
      await refreshSession();
      toast({
        type: 'success',
        title: 'App Customized & Saved',
        message: 'Branding, modules, stations, currency & tax configuration updated live.',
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

  const openCreateBranch = () => {
    setEditingBranch(null);
    setBranchName('');
    setBranchCode('');
    setBranchAddress('');
    setBranchPhone('');
    setIsBranchModalOpen(true);
  };

  const openEditBranch = (br: BranchRow) => {
    setEditingBranch(br);
    setBranchName(br.name);
    setBranchCode(br.code);
    setBranchAddress(br.address);
    setBranchPhone(br.phone);
    setIsBranchModalOpen(true);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingBranch(true);
    try {
      const payload = {
        name: branchName.trim(),
        code: branchCode.trim().toUpperCase(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
      };
      if (editingBranch) {
        await apiFetch(`/branches/${editingBranch.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'Branch Updated', message: `${payload.name} updated.` });
      } else {
        await apiFetch('/branches', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'New Branch Added', message: `${payload.name} is ready for operations.` });
      }
      setIsBranchModalOpen(false);
      await Promise.all([loadSettings(), refreshSession()]);
    } catch (err: any) {
      toast({ type: 'error', title: 'Branch Save Failed', message: err?.message || 'Unable to save branch' });
    } finally {
      setIsSavingBranch(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customize Restaurant &amp; Branches</h1>
          <p className="text-sm text-slate-500">
            Tailor branding, currency, enabled workflows, kitchen stations, tax rules &amp; outlets to your restaurant.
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
        <>
          <form onSubmit={handleSave} className="space-y-6">
            {/* 1. Branding & Profile */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
                  <Building className="w-4 h-4 text-brand-600" />
                  Restaurant Identity &amp; Localization
                </h2>
                <p className="text-xs text-slate-500">Shown across Staff Web, Waiter App, Invoices &amp; QR Customer Menu.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Restaurant / Brand Name" value={name} onChange={(e) => setName(e.target.value)} required />
                <Input label="Tagline" placeholder="e.g. Wood-Fired Bistro & Bar" value={tagline} onChange={(e) => setTagline(e.target.value)} />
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
                <Input label="Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="sm:col-span-2">
                  <Input
                    label="Logo Image URL (optional)"
                    placeholder="https://example.com/logo.png"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-slate-500" />
                    Brand Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-10 w-12 rounded-lg border border-slate-300 cursor-pointer"
                      aria-label="Primary brand color"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      placeholder="#4f46e5"
                    />
                  </div>
                </div>
              </div>

              <Input
                label="Receipt / Menu Footer Note"
                placeholder="Thank you for dining with us!"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
              />
            </div>

            {/* 2. Usage Mode & Feature Toggles */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-brand-600" />
                  Usage Profile &amp; Active Modules
                </h2>
                <p className="text-xs text-slate-500">
                  Customize the app layout for how your venue operates (hides unused screens from sidebar &amp; QR portal).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(Object.keys(RestaurantUsagePresets) as RestaurantUsageType[]).map((key) => {
                  const preset = RestaurantUsagePresets[key];
                  const active = usageType === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyUsagePreset(key)}
                      className={`text-left p-3.5 rounded-xl border transition-all ${
                        active
                          ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-600'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-900">{preset.label}</div>
                      <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{preset.description}</div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">Feature Toggles</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  {[
                    { key: 'dineIn', label: 'Dine-In Tables & Floor', group: 'features' },
                    { key: 'qsr', label: 'QSR Fast Counter POS', group: 'features' },
                    { key: 'qrOrdering', label: 'Customer QR Self-Ordering', group: 'features' },
                    { key: 'kitchenDisplay', label: 'Kitchen Display (KDS)', group: 'features' },
                    { key: 'reports', label: 'Sales Reports & Analytics', group: 'features' },
                    { key: 'hotel', label: 'Hotel PMS (Rooms & Guests)', group: 'modules' },
                  ].map((item) => {
                    const checked =
                      item.group === 'modules'
                        ? modules[item.key as keyof typeof modules]
                        : features[item.key as keyof typeof features];
                    return (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(checked)}
                          onChange={(e) => {
                            const val = e.target.checked;
                            if (item.group === 'modules') {
                              setModules((prev) => ({ ...prev, [item.key]: val }));
                            } else {
                              setFeatures((prev) => ({ ...prev, [item.key]: val }));
                            }
                          }}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        <span className="font-medium text-slate-800 text-xs">{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 3. Custom Kitchen Stations */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
                  <ChefHat className="w-4 h-4 text-brand-600" />
                  Kitchen Preparation Stations
                </h2>
                <p className="text-xs text-slate-500">
                  Menu items &amp; KOT tickets route directly to these stations on your Kitchen Display (e.g. Tandoor, Sushi Bar, Espresso).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {kitchenStations.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <div className="flex-1">
                      <input
                        type="text"
                        value={st.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          setKitchenStations((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, label: val } : row))
                          );
                        }}
                        className="w-full text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded px-2 py-1"
                        aria-label={`Station ${st.id} label`}
                      />
                      <span className="text-[10px] font-mono text-slate-500">ID: {st.id}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeKitchenStation(st.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                      title="Remove station"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-end gap-2 pt-2">
                <div className="flex-1 max-w-sm">
                  <Input
                    label="Add Custom Station"
                    placeholder="e.g. Sushi Bar, Juice Counter, Pizza Oven"
                    value={newStationLabel}
                    onChange={(e) => setNewStationLabel(e.target.value)}
                  />
                </div>
                <Button type="button" variant="outline" onClick={addKitchenStation}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Station
                </Button>
              </div>
            </div>

            {/* 4. Taxes & Service Charges */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-brand-600" />
                  Tax &amp; Service Charge Settings
                </h2>
                <p className="text-xs text-slate-500">Applied server-side on order placement and invoices.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="GSTIN / Tax ID" value={gstin} onChange={(e) => setGstin(e.target.value)} />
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
                  Save Customization
                </Button>
              </div>
            </div>
          </form>

          {/* 5. Branch / Outlet Management */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-brand-600" />
                  Outlets &amp; Branches ({branchList.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Add multiple outlets under one restaurant group and switch between them live.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={openCreateBranch}>
                <Plus className="w-4 h-4 mr-1" />
                Add Branch
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {branchList.map((br) => {
                const isActive = br.id === activeBranch?.id;
                return (
                  <div
                    key={br.id}
                    className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                      isActive ? 'border-brand-500 bg-brand-50/40' : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 truncate">{br.name}</span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                          {br.code}
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-600 text-white">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">{br.address}</p>
                      <p className="text-xs text-slate-500">{br.phone}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isActive && (
                        <Button type="button" variant="outline" size="sm" onClick={() => switchBranch(br.id)}>
                          Switch
                        </Button>
                      )}
                      <Button type="button" variant="outline" size="sm" onClick={() => openEditBranch(br)}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Modal
            isOpen={isBranchModalOpen}
            onClose={() => setIsBranchModalOpen(false)}
            title={editingBranch ? `Edit Branch: ${editingBranch.name}` : 'Add New Branch / Outlet'}
          >
            <form onSubmit={handleSaveBranch} className="space-y-4">
              <Input label="Branch Name" value={branchName} onChange={(e) => setBranchName(e.target.value)} required />
              <Input
                label="Branch Code (e.g. DOWNTOWN)"
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                maxLength={10}
                required
              />
              <Input label="Full Address" value={branchAddress} onChange={(e) => setBranchAddress(e.target.value)} required />
              <Input label="Contact Phone" value={branchPhone} onChange={(e) => setBranchPhone(e.target.value)} required />
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsBranchModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={isSavingBranch}>
                  {editingBranch ? 'Save Changes' : 'Create Branch'}
                </Button>
              </div>
            </form>
          </Modal>
        </>
      )}
    </div>
  );
}
