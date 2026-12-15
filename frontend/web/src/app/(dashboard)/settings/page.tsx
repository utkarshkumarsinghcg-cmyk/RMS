'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  Building2,
  ChefHat,
  MapPin,
  Palette,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Settings2,
  Store,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import { Permissions, RestaurantUsageType, SupportedCurrencies } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import type { ApiBranch, Features, KitchenStation } from '@/lib/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Kpi, Notice, Panel, PanelBody, PanelFooter, PanelHeader } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type SettingsTab = 'business' | 'branding' | 'modules' | 'branches' | 'stations';

interface ProfileForm {
  name: string;
  usageType: string;
  currency: string;
  timezone: string;
  gstin: string;
  taxRatePercent: string;
  serviceChargePercent: string;
}

interface BrandingForm {
  tagline: string;
  logoUrl: string;
  primaryColor: string;
  receiptFooter: string;
}

interface BranchForm {
  name: string;
  code: string;
  address: string;
  phone: string;
}

const usageOptions = [
  { value: RestaurantUsageType.DINE_IN, label: 'Dine-in restaurant' },
  { value: RestaurantUsageType.QSR, label: 'Quick service' },
  { value: RestaurantUsageType.CAFE, label: 'Café / bakery' },
  { value: RestaurantUsageType.CLOUD_KITCHEN, label: 'Cloud kitchen' },
  { value: RestaurantUsageType.HOTEL_RESTAURANT, label: 'Hotel restaurant' },
];

const featureRows: Array<{
  key: keyof Features;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'dineIn', label: 'Dine-in floor', description: 'Tables, seating, and table-side ordering.', icon: UtensilsCrossed },
  { key: 'qsr', label: 'Counter POS', description: 'Fast takeaway and delivery tickets at the counter.', icon: Zap },
  { key: 'qrOrdering', label: 'QR ordering', description: 'Guest-facing menus and self-ordering by table.', icon: QrCode },
  { key: 'kitchenDisplay', label: 'Kitchen display', description: 'Standalone KDS with station routing and timers.', icon: ChefHat },
  { key: 'reservations', label: 'Hotel front desk', description: 'Rooms, reservations, guests, and housekeeping.', icon: BedDouble },
  { key: 'reports', label: 'Reports', description: 'Sales, tax, payments, and reconciliation exports.', icon: BarChart3 },
];

const sectionLabels: Record<SettingsTab, string> = {
  business: 'Business profile',
  branding: 'Brand & receipt',
  modules: 'Modules & features',
  branches: 'Branches',
  stations: 'Kitchen stations',
};

export default function SettingsPage() {
  const {
    business,
    branches: sessionBranches,
    activeBranch,
    hasPermission,
    refreshSession,
    scope,
  } = useAuth();
  const { success, error: toastError } = useToast();

  const canUpdate = hasPermission(Permissions.BUSINESS_UPDATE);
  const canCreateBranch = hasPermission(Permissions.BRANCH_CREATE);
  const canUpdateBranch = hasPermission(Permissions.BRANCH_UPDATE);

  const branches = useAsync<ApiBranch[]>(() => api.get('/branches'), [activeBranch?.id], {
    enabled: canUpdate,
  });

  const [tab, setTab] = useState<SettingsTab>('business');
  const [busy, setBusy] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfileForm>({
    name: '',
    usageType: RestaurantUsageType.DINE_IN,
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    gstin: '',
    taxRatePercent: '5',
    serviceChargePercent: '0',
  });
  const [branding, setBranding] = useState<BrandingForm>({
    tagline: '',
    logoUrl: '',
    primaryColor: '#4f46e5',
    receiptFooter: '',
  });
  const [modules, setModules] = useState({ restaurant: true, hotel: false, cafe: false });
  const [features, setFeatures] = useState<Record<keyof Features, boolean>>({
    dineIn: true,
    qsr: true,
    qrOrdering: true,
    kitchenDisplay: true,
    reservations: true,
    reports: true,
  });
  const [stations, setStations] = useState<KitchenStation[]>([{ id: 'kitchen', label: 'Kitchen' }]);

  const [branchFormOpen, setBranchFormOpen] = useState(false);
  const [editBranch, setEditBranch] = useState<ApiBranch | null>(null);
  const [branchForm, setBranchForm] = useState<BranchForm>({ name: '', code: '', address: '', phone: '' });
  const [branchError, setBranchError] = useState<string | null>(null);
  const [branchSaving, setBranchSaving] = useState(false);

  useEffect(() => {
    if (!business) return;
    setProfile({
      name: business.name || '',
      usageType: business.usageType || RestaurantUsageType.DINE_IN,
      currency: business.currency || 'INR',
      timezone: business.timezone || 'Asia/Kolkata',
      gstin: business.taxSettings?.gstin || '',
      taxRatePercent: String(business.taxSettings?.taxRatePercent ?? 5),
      serviceChargePercent: String(business.taxSettings?.serviceChargePercent ?? 0),
    });
    setBranding({
      tagline: business.branding?.tagline || '',
      logoUrl: business.branding?.logoUrl || '',
      primaryColor: business.branding?.primaryColor || '#4f46e5',
      receiptFooter: business.branding?.receiptFooter || '',
    });
    setModules({
      restaurant: business.modules?.restaurant !== false,
      hotel: Boolean(business.modules?.hotel),
      cafe: Boolean(business.modules?.cafe),
    });
    setFeatures({
      dineIn: business.features?.dineIn !== false,
      qsr: business.features?.qsr !== false,
      qrOrdering: business.features?.qrOrdering !== false,
      kitchenDisplay: business.features?.kitchenDisplay !== false,
      reservations: business.features?.reservations !== false,
      reports: business.features?.reports !== false,
    });
    setStations(
      business.kitchenStations?.length
        ? business.kitchenStations
        : [{ id: 'kitchen', label: 'Kitchen' }]
    );
  }, [business]);

  const branchRows = useMemo<ApiBranch[]>(() => {
    if (branches.data?.length) return branches.data;
    return sessionBranches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      code: branch.code,
      address: branch.address || '',
      phone: '',
      isActive: true,
    }));
  }, [branches.data, sessionBranches]);

  const moduleCount = [modules.restaurant, modules.hotel, modules.cafe].filter(Boolean).length;
  const enabledFeatureCount = Object.values(features).filter(Boolean).length;
  const activeBranches = branchRows.length;

  const saveBusiness = async (payload: unknown, message: string, section: string) => {
    setBusy(section);
    try {
      await api.patch('/businesses/current', payload);
      success(message, business?.name || 'Settings saved');
      await refreshSession();
    } catch (err) {
      toastError('Could not save settings', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const submitProfile = () => {
    if (profile.name.trim().length < 2) {
      toastError('Business name is too short', 'Use at least two characters.');
      return;
    }
    const taxRate = Number(profile.taxRatePercent);
    const serviceCharge = Number(profile.serviceChargePercent);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      toastError('Invalid tax rate', 'Use a rate between 0 and 100.');
      return;
    }
    if (!Number.isFinite(serviceCharge) || serviceCharge < 0 || serviceCharge > 100) {
      toastError('Invalid service charge', 'Use a rate between 0 and 100.');
      return;
    }
    void saveBusiness(
      {
        name: profile.name.trim(),
        usageType: profile.usageType,
        currency: profile.currency,
        timezone: profile.timezone.trim() || 'Asia/Kolkata',
        taxSettings: {
          gstin: profile.gstin.trim() || undefined,
          taxRatePercent: taxRate,
          serviceChargePercent: serviceCharge,
        },
      },
      'Business profile saved',
      'profile'
    );
  };

  const submitBranding = () => {
    if (!/^#[0-9a-fA-F]{6}$/.test(branding.primaryColor)) {
      toastError('Invalid brand colour', 'Use a six-digit hex value like #C6861F.');
      return;
    }
    if (branding.logoUrl && !/^https?:\/\//i.test(branding.logoUrl)) {
      toastError('Invalid logo URL', 'Logo URLs must start with http:// or https://.');
      return;
    }
    void saveBusiness(
      {
        branding: {
          tagline: branding.tagline.trim(),
          logoUrl: branding.logoUrl.trim(),
          primaryColor: branding.primaryColor,
          receiptFooter: branding.receiptFooter.trim(),
        },
      },
      'Brand settings saved',
      'branding'
    );
  };

  const submitModules = () => {
    void saveBusiness(
      { modules, features },
      'Modules and features saved',
      'modules'
    );
  };

  const submitStations = () => {
    const cleaned = stations
      .map((station) => ({ id: station.id.trim().toLowerCase(), label: station.label.trim() }))
      .filter((station) => station.id || station.label);
    if (!cleaned.length) {
      toastError('Add at least one station', 'Kitchen routing needs a destination.');
      return;
    }
    const invalid = cleaned.find(
      (station) => !/^[a-z0-9_-]{2,30}$/.test(station.id) || !station.label
    );
    if (invalid) {
      toastError(
        'Check the station details',
        'IDs need 2–30 lowercase letters, numbers, - or _, and every station needs a label.'
      );
      return;
    }
    if (new Set(cleaned.map((station) => station.id)).size !== cleaned.length) {
      toastError('Duplicate station IDs', 'Each station ID must be unique.');
      return;
    }
    void saveBusiness({ kitchenStations: cleaned }, 'Kitchen stations saved', 'stations');
  };

  const openCreateBranch = () => {
    setEditBranch(null);
    setBranchForm({ name: '', code: '', address: '', phone: '' });
    setBranchError(null);
    setBranchFormOpen(true);
  };

  const openEditBranch = (branch: ApiBranch) => {
    setEditBranch(branch);
    setBranchForm({
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
    });
    setBranchError(null);
    setBranchFormOpen(true);
  };

  const submitBranch = async () => {
    if (branchForm.name.trim().length < 2) return setBranchError('Branch name is required.');
    if (branchForm.code.trim().length < 2) return setBranchError('A branch code of 2+ characters is required.');
    if (branchForm.address.trim().length < 5) return setBranchError('A full address is required.');
    if (branchForm.phone.trim().length < 7) return setBranchError('A contact phone number is required.');

    setBranchSaving(true);
    setBranchError(null);
    const payload = {
      name: branchForm.name.trim(),
      code: branchForm.code.trim().toUpperCase(),
      address: branchForm.address.trim(),
      phone: branchForm.phone.trim(),
    };
    try {
      if (editBranch) {
        await api.patch(`/branches/${editBranch.id}`, payload);
        success('Branch updated', payload.name);
      } else {
        await api.post('/branches', payload);
        success('Branch created', payload.name);
      }
      setBranchFormOpen(false);
      await Promise.all([branches.refresh(true), refreshSession()]);
    } catch (err) {
      setBranchError(errorMessage(err));
    } finally {
      setBranchSaving(false);
    }
  };

  if (!business) {
    return (
      <div className="pb-10">
        <PageHeader title="Settings" description="Business profile, brand, modules, branches, and kitchen stations." />
        <div className="sheet p-6">
          <div className="space-y-3">
            <div className="h-6 w-44 animate-pulse rounded bg-bone" />
            <div className="h-10 w-full animate-pulse rounded bg-bone" />
            <div className="h-10 w-2/3 animate-pulse rounded bg-bone" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <PageHeader
        title="Settings"
        description="The operating shape of the business — identity, tax, modules, branches, and the kitchen's stations."
        meta={
          <>
            <Badge tone="neutral">{business.name}</Badge>
            <Badge tone="neutral">{scope?.role ? scope.role.replace(/_/g, ' ') : 'member'}</Badge>
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={cn('h-3.5 w-3.5', branches.refreshing && 'animate-spin')} />}
            onClick={() => void Promise.all([refreshSession(), branches.refresh(true)])}
          >
            Refresh
          </Button>
        }
      />

      {!canUpdate && (
        <Notice tone="warning" className="mb-4">
          You can view settings but not change them. Ask an owner or manager for business.update.
        </Notice>
      )}

      <section className="sheet mb-4 overflow-hidden">
        <div className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
          <div className="px-4 py-4 sm:px-5">
            <Kpi label="Modules" value={moduleCount} sub="Restaurant, hotel, café" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Features" value={`${enabledFeatureCount}/6`} tone="sage" sub="Turned on for the team" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Branches" value={activeBranches} sub="In the operating footprint" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Stations" value={stations.length} sub="Kitchen routing points" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="sheet p-2">
            <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
              {(
                [
                  { value: 'business', label: 'Business', icon: Store },
                  { value: 'branding', label: 'Brand & receipt', icon: Palette },
                  { value: 'modules', label: 'Modules & features', icon: Settings2 },
                  { value: 'branches', label: 'Branches', icon: Building2 },
                  { value: 'stations', label: 'Kitchen stations', icon: ChefHat },
                ] as Array<{ value: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.value;
                return (
                  <button
                    key={item.value}
                    onClick={() => setTab(item.value)}
                    className={cn(
                      'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-medium transition-colors lg:w-full',
                      active ? 'bg-bottle text-paper' : 'text-ink-soft hover:bg-bone'
                    )}
                  >
                    <Icon className={cn('h-4 w-4', active ? 'text-saffron' : 'text-muted')} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="mt-3 hidden rounded-xl border border-line bg-bone/50 px-3.5 py-3 text-[10.5px] leading-relaxed text-muted lg:block">
            <div className="font-medium text-ink-soft">{sectionLabels[tab]}</div>
            <p className="mt-1">Changes apply across the business and are recorded in the audit log.</p>
          </div>
        </aside>

        <div className="min-w-0">
          {tab === 'business' && (
            <Panel>
              <PanelHeader
                title="Business profile"
                description="Legal identity, currency, timezone, and tax defaults."
                actions={<Badge tone="neutral">{profile.currency}</Badge>}
              />
              <PanelBody className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Business name" required className="sm:col-span-2">
                    <Input
                      value={profile.name}
                      onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Mise"
                      disabled={!canUpdate}
                    />
                  </Field>
                  <Field label="Operating model">
                    <Select
                      value={profile.usageType}
                      onChange={(e) => setProfile((prev) => ({ ...prev, usageType: e.target.value }))}
                      disabled={!canUpdate}
                    >
                      {usageOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Currency">
                    <Select
                      value={profile.currency}
                      onChange={(e) => setProfile((prev) => ({ ...prev, currency: e.target.value }))}
                      disabled={!canUpdate}
                    >
                      {SupportedCurrencies.map((currency) => (
                        <option key={currency.code} value={currency.code}>
                          {currency.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Timezone" hint="IANA timezone, used for daily reports and receipts.">
                    <Input
                      value={profile.timezone}
                      onChange={(e) => setProfile((prev) => ({ ...prev, timezone: e.target.value }))}
                      placeholder="Asia/Kolkata"
                      className="font-mono"
                      disabled={!canUpdate}
                    />
                  </Field>
                  <Field label="GSTIN" hint="Printed on invoices when set.">
                    <Input
                      value={profile.gstin}
                      onChange={(e) => setProfile((prev) => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
                      placeholder="27ABCDE1234F1Z5"
                      className="font-mono"
                      disabled={!canUpdate}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="GST / tax rate %" hint="Applied to taxable menu items.">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={profile.taxRatePercent}
                      onChange={(e) => setProfile((prev) => ({ ...prev, taxRatePercent: e.target.value }))}
                      className="font-mono"
                      disabled={!canUpdate}
                    />
                  </Field>
                  <Field label="Service charge %" hint="Optional charge added to bills.">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={profile.serviceChargePercent}
                      onChange={(e) => setProfile((prev) => ({ ...prev, serviceChargePercent: e.target.value }))}
                      className="font-mono"
                      disabled={!canUpdate}
                    />
                  </Field>
                </div>

                <div className="rounded-lg border border-line bg-bone/50 px-3.5 py-2.5 text-[10.5px] leading-relaxed text-muted">
                  Currency changes affect how new amounts are displayed. Existing invoices keep their recorded snapshots.
                </div>
              </PanelBody>
              <PanelFooter>
                <span className="text-[10.5px] text-muted">Currency {profile.currency} · {profile.timezone}</span>
                <Button
                  size="sm"
                  icon={<Save className="h-3.5 w-3.5" />}
                  loading={busy === 'profile'}
                  disabled={!canUpdate}
                  onClick={submitProfile}
                >
                  Save profile
                </Button>
              </PanelFooter>
            </Panel>
          )}

          {tab === 'branding' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
              <Panel>
                <PanelHeader
                  title="Brand & receipt"
                  description="How the guest-facing menu and printed receipts show up."
                  actions={<Palette className="h-4 w-4 text-muted" />}
                />
                <PanelBody className="space-y-4">
                  <Field label="Tagline" hint="Up to 120 characters; shown on menus and the receipt.">
                    <Input
                      value={branding.tagline}
                      onChange={(e) => setBranding((prev) => ({ ...prev, tagline: e.target.value }))}
                      placeholder="Every table, ticket, and room — in place."
                      maxLength={120}
                      disabled={!canUpdate}
                    />
                  </Field>
                  <Field label="Logo URL" hint="Optional. Leave blank to use the Mise mark.">
                    <Input
                      value={branding.logoUrl}
                      onChange={(e) => setBranding((prev) => ({ ...prev, logoUrl: e.target.value }))}
                      placeholder="https://…"
                      type="url"
                      disabled={!canUpdate}
                    />
                  </Field>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Primary colour" hint="Used by the guest menu and accents.">
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(branding.primaryColor) ? branding.primaryColor : '#4f46e5'}
                          onChange={(e) => setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                          className="h-10 w-12 cursor-pointer rounded-lg border border-line bg-card p-1"
                          aria-label="Choose brand colour"
                          disabled={!canUpdate}
                        />
                        <Input
                          value={branding.primaryColor}
                          onChange={(e) => setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                          placeholder="#4f46e5"
                          className="font-mono uppercase"
                          maxLength={7}
                          disabled={!canUpdate}
                        />
                      </div>
                    </Field>
                    <Field label="Receipt footer" hint="Up to 200 characters.">
                      <Input
                        value={branding.receiptFooter}
                        onChange={(e) => setBranding((prev) => ({ ...prev, receiptFooter: e.target.value }))}
                        placeholder="Thank you. Please visit again."
                        maxLength={200}
                        disabled={!canUpdate}
                      />
                    </Field>
                  </div>
                </PanelBody>
                <PanelFooter>
                  <span className="text-[10.5px] text-muted">Guest menus fall back to Mise green when no colour is set.</span>
                  <Button
                    size="sm"
                    icon={<Save className="h-3.5 w-3.5" />}
                    loading={busy === 'branding'}
                    disabled={!canUpdate}
                    onClick={submitBranding}
                  >
                    Save brand
                  </Button>
                </PanelFooter>
              </Panel>

              <aside className="sheet self-start overflow-hidden">
                <div className="border-b border-line px-4 py-3">
                  <div className="label">Guest preview</div>
                </div>
                <div className="p-4">
                  <div
                    className="relative overflow-hidden rounded-xl border border-line p-4 text-paper"
                    style={{ backgroundColor: branding.primaryColor }}
                  >
                    <div className="absolute inset-0 bg-dot-grid opacity-30" aria-hidden />
                    <div className="relative">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-paper/70">
                          Table 12 · Menu
                        </span>
                        <span className="h-2 w-2 rounded-full bg-paper/80" />
                      </div>
                      <div className="mt-5 font-display text-[24px] leading-none tracking-[-0.02em]">
                        {business.name}
                      </div>
                      <div className="mt-1.5 text-[10.5px] leading-relaxed text-paper/75">
                        {branding.tagline || 'Every table, ticket, and room — in place.'}
                      </div>
                      <div className="mt-5 flex items-center justify-between gap-2">
                        <span className="rounded-full border border-paper/30 px-2 py-0.5 text-[9px]">
                          Scan · order · relax
                        </span>
                        <span className="font-mono text-[9px] text-paper/70">Mise</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 rounded-lg border border-dashed border-line bg-bone/40 px-3 py-2.5 text-center font-mono text-[9px] leading-relaxed text-muted">
                    {branding.receiptFooter || 'Thank you. Please visit again.'}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-muted">
                    <span>Brand accent</span>
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <i
                        className="h-3 w-3 rounded-full border border-line"
                        style={{ backgroundColor: branding.primaryColor }}
                      />
                      {branding.primaryColor.toUpperCase()}
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {tab === 'modules' && (
            <div className="space-y-4">
              <Panel>
                <PanelHeader
                  title="Modules"
                  description="Which operating surfaces this business can use."
                  actions={<Settings2 className="h-4 w-4 text-muted" />}
                />
                <PanelBody className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      { key: 'restaurant', label: 'Restaurant', description: 'Floor, orders, menu, kitchen.', icon: UtensilsCrossed },
                      { key: 'hotel', label: 'Hotel', description: 'Rooms, reservations, guests.', icon: BedDouble },
                      { key: 'cafe', label: 'Café', description: 'Counter service and quick tickets.', icon: Store },
                    ] as Array<{ key: keyof typeof modules; label: string; description: string; icon: React.ComponentType<{ className?: string }> }>
                  ).map((module) => {
                    const Icon = module.icon;
                    const active = modules[module.key];
                    return (
                      <button
                        key={module.key}
                        type="button"
                        onClick={() => canUpdate && setModules((prev) => ({ ...prev, [module.key]: !prev[module.key] }))}
                        disabled={!canUpdate}
                        className={cn(
                          'rounded-xl border p-3.5 text-left transition-colors',
                          active ? 'border-sage/50 bg-sage-bg/40' : 'border-line bg-card hover:border-line-strong'
                        )}
                        aria-pressed={active}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              'flex h-8 w-8 items-center justify-center rounded-lg border',
                              active ? 'border-sage/40 bg-card text-sage' : 'border-line bg-bone text-muted'
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span
                            className={cn(
                              'h-2 w-2 rounded-full',
                              active ? 'bg-sage' : 'bg-line-strong'
                            )}
                          />
                        </div>
                        <div className="mt-2.5 text-[13px] font-medium text-ink">{module.label}</div>
                        <div className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{module.description}</div>
                      </button>
                    );
                  })}
                </PanelBody>
              </Panel>

              <Panel>
                <PanelHeader
                  title="Features"
                  description="Granular switches inside the enabled modules."
                  actions={<Badge tone="sage">{enabledFeatureCount}/6 on</Badge>}
                />
                <PanelBody className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {featureRows.map((row) => {
                    const Icon = row.icon;
                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => canUpdate && setFeatures((prev) => ({ ...prev, [row.key]: !prev[row.key] }))}
                        disabled={!canUpdate}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors',
                          features[row.key]
                            ? 'border-line bg-card'
                            : 'border-line/60 bg-bone/40 opacity-80'
                        )}
                        aria-pressed={features[row.key]}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
                            features[row.key] ? 'border-line bg-bone text-ink-soft' : 'border-line bg-card text-muted'
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-medium text-ink">{row.label}</span>
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                features[row.key] ? 'bg-sage' : 'bg-line-strong'
                              )}
                            />
                          </span>
                          <span className="mt-0.5 block text-[10.5px] leading-relaxed text-muted">
                            {row.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </PanelBody>
                <PanelFooter>
                  <span className="text-[10.5px] text-muted">
                    Turning off a feature hides its navigation for everyone in this business.
                  </span>
                  <Button
                    size="sm"
                    icon={<Save className="h-3.5 w-3.5" />}
                    loading={busy === 'modules'}
                    disabled={!canUpdate}
                    onClick={submitModules}
                  >
                    Save modules
                  </Button>
                </PanelFooter>
              </Panel>
            </div>
          )}

          {tab === 'branches' && (
            <Panel>
              <PanelHeader
                title="Branches"
                description="The physical footprint. Staff and operations are scoped to a branch."
                actions={
                  canCreateBranch ? (
                    <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateBranch}>
                      New branch
                    </Button>
                  ) : undefined
                }
              />
              <PanelBody>
                {branches.loading && branchRows.length === 0 && (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="h-20 animate-pulse rounded-lg bg-bone/80" />
                    ))}
                  </div>
                )}
                {!branches.loading && branches.error && branchRows.length === 0 && (
                  <ErrorState message={branches.error} onRetry={() => void branches.refresh()} />
                )}
                {!branches.loading && branchRows.length === 0 && (
                  <EmptyState
                    compact
                    icon={<Building2 className="h-5 w-5" />}
                    title="No branches yet"
                    description="Add the first operating location."
                    action={
                      canCreateBranch ? (
                        <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateBranch}>
                          Add a branch
                        </Button>
                      ) : undefined
                    }
                  />
                )}
                {branchRows.length > 0 && (
                  <div className="space-y-2.5">
                    {branchRows.map((branch) => {
                      const active = branch.id === activeBranch?.id;
                      return (
                        <article
                          key={branch.id}
                          className={cn(
                            'flex flex-col gap-2 rounded-lg border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between',
                            active ? 'border-sage/50 bg-sage-bg/30' : 'border-line bg-card'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-[17px] leading-tight text-ink">{branch.name}</span>
                              <span className="rounded border border-line bg-bone px-1.5 py-0.5 font-mono text-[9px] text-muted">
                                {branch.code}
                              </span>
                              {active && <Badge tone="sage">Active</Badge>}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" /> {branch.address || 'No address'}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3" /> {branch.phone || 'No phone'}
                              </span>
                            </div>
                          </div>
                          {canUpdateBranch && (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<Pencil className="h-3.5 w-3.5" />}
                              onClick={() => openEditBranch(branch as ApiBranch)}
                            >
                              Edit
                            </Button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </PanelBody>
              <PanelFooter>
                <span className="text-[10.5px] text-muted">
                  Switch branches from the rail; new branches appear for owners immediately.
                </span>
              </PanelFooter>
            </Panel>
          )}

          {tab === 'stations' && (
            <Panel>
              <PanelHeader
                title="Kitchen stations"
                description="Where menu items are routed on the kitchen display and tickets."
                actions={<Badge tone="neutral">{stations.length}</Badge>}
              />
              <PanelBody className="space-y-3">
                <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_32px] gap-2 px-0.5 text-[10.5px] text-muted sm:grid">
                  <span>Station ID</span>
                  <span>Display label</span>
                  <span />
                </div>
                {stations.map((station, index) => (
                  <div
                    key={`${station.id}-${index}`}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-line bg-paper p-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_32px] sm:items-center sm:border-0 sm:bg-transparent sm:p-0"
                  >
                    <Input
                      value={station.id}
                      onChange={(e) =>
                        setStations((prev) =>
                          prev.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, id: e.target.value.toLowerCase().replace(/\s+/g, '-') }
                              : entry
                          )
                        )
                      }
                      placeholder="tandoor"
                      className="h-9 font-mono text-[12px]"
                      disabled={!canUpdate}
                      aria-label={`Station ${index + 1} ID`}
                    />
                    <Input
                      value={station.label}
                      onChange={(e) =>
                        setStations((prev) =>
                          prev.map((entry, entryIndex) =>
                            entryIndex === index ? { ...entry, label: e.target.value } : entry
                          )
                        )
                      }
                      placeholder="Tandoor"
                      className="h-9 text-[12px]"
                      disabled={!canUpdate}
                      aria-label={`Station ${index + 1} label`}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 justify-self-start text-muted hover:text-oxblood sm:justify-self-end"
                      aria-label={`Remove ${station.label || 'station'}`}
                      disabled={!canUpdate || stations.length <= 1}
                      onClick={() => setStations((prev) => prev.filter((_, entryIndex) => entryIndex !== index))}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  disabled={!canUpdate || stations.length >= 12}
                  onClick={() =>
                    setStations((prev) => [...prev, { id: `station-${prev.length + 1}`, label: '' }])
                  }
                >
                  Add station
                </Button>
                <div className="rounded-lg border border-line bg-bone/50 px-3.5 py-2.5 text-[10.5px] leading-relaxed text-muted">
                  Matches the station field on menu items. IDs must be lowercase, 2–30 characters, and can use numbers, - or _.
                  Between 1 and 12 stations are allowed.
                </div>
              </PanelBody>
              <PanelFooter>
                <span className="text-[10.5px] text-muted">
                  {featureRows.find((row) => row.key === 'kitchenDisplay') && features.kitchenDisplay
                    ? 'Kitchen display is enabled.'
                    : 'Kitchen display is disabled — stations still print on tickets.'}
                </span>
                <Button
                  size="sm"
                  icon={<Save className="h-3.5 w-3.5" />}
                  loading={busy === 'stations'}
                  disabled={!canUpdate}
                  onClick={submitStations}
                >
                  Save stations
                </Button>
              </PanelFooter>
            </Panel>
          )}
        </div>
      </div>

      <Modal
        open={branchFormOpen}
        onClose={() => setBranchFormOpen(false)}
        title={editBranch ? `Edit ${editBranch.name}` : 'New branch'}
        description={editBranch ? 'Update the operating details for this location.' : 'Add a new operating location to the business.'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBranchFormOpen(false)} disabled={branchSaving}>
              Cancel
            </Button>
            <Button onClick={() => void submitBranch()} loading={branchSaving}>
              {editBranch ? 'Save branch' : 'Create branch'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {branchError && <Notice tone="danger">{branchError}</Notice>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Branch name" required className="sm:col-span-2">
              <Input
                value={branchForm.name}
                onChange={(e) => setBranchForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Indiranagar"
                autoFocus
              />
            </Field>
            <Field label="Code" required hint="2–10 characters">
              <Input
                value={branchForm.code}
                onChange={(e) => setBranchForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                placeholder="BLR-02"
                className="font-mono uppercase"
                maxLength={10}
              />
            </Field>
          </div>
          <Field label="Address" required>
            <Textarea
              value={branchForm.address}
              onChange={(e) => setBranchForm((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="100 Feet Road, Indiranagar, Bengaluru 560038"
              rows={2}
            />
          </Field>
          <Field label="Phone" required>
            <Input
              value={branchForm.phone}
              onChange={(e) => setBranchForm((prev) => ({ ...prev, phone: e.target.value }))}
              placeholder="+91 80 4123 5678"
              inputMode="tel"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
