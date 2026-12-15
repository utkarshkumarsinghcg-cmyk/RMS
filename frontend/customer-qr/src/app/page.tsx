'use client';

import React, { useEffect, useState } from 'react';
import { GuestMenuView } from '@/components/customer/GuestMenuView';
import { api } from '@/lib/api';

interface PublicVenue {
  businessId: string;
  businessName: string;
  tagline: string;
  primaryColor: string;
  branchId: string;
  branchName: string;
  tables: Array<{ id: string; number: string; floor: string; capacity: number }>;
}

export default function CustomerQrHomePage() {
  const [venues, setVenues] = useState<PublicVenue[]>([]);
  const [selected, setSelected] = useState<{ code: string; branchId?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const explicitTable = params?.get('table') || params?.get('tableId') || '';
    const explicitBranch = params?.get('branchId') || undefined;

    if (explicitTable) {
      setSelected({ code: explicitTable, branchId: explicitBranch });
      setLoading(false);
      return;
    }

    api
      .get<PublicVenue[]>('/public/venues')
      .then((list) => {
        if (!active) return;
        const rows = Array.isArray(list) ? list : [];
        setVenues(rows);

        const defaultVenue =
          rows.find((v) => v.businessName.toLowerCase().includes('bomabywala')) ||
          rows.find((v) => v.businessName.toLowerCase().includes('bombay')) ||
          rows[0];

        const defaultTable =
          defaultVenue?.tables.find((t) => t.number.toUpperCase() === 'T-02') ||
          defaultVenue?.tables[0];

        if (defaultVenue && defaultTable) {
          setSelected({ code: defaultTable.id, branchId: defaultVenue.branchId });
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load venue menu');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-paper">
        <div className="mx-auto max-w-2xl px-4 py-6">
          <div className="h-40 animate-pulse rounded-2xl bg-bone" />
          <div className="mt-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-bone/80" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (!selected) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper p-5 text-center">
        <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6">
          <h1 className="font-display text-[24px] text-ink">Scan a Table QR Code</h1>
          <p className="mt-2 text-[13px] text-muted">
            {loadError || 'No active QR dining tables are configured yet.'}
          </p>
        </div>
      </main>
    );
  }

  return (
    <>
      <GuestMenuView code={selected.code} branchId={selected.branchId} />
      {venues.length > 0 && (
        <div className="fixed right-3 top-3 z-40">
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            className="rounded-full border border-paper/30 bg-ink/80 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-paper backdrop-blur-sm hover:bg-ink"
          >
            {pickerOpen ? 'Close' : 'Switch table'}
          </button>
          {pickerOpen && (
            <div className="mt-2 w-72 max-h-80 overflow-y-auto rounded-2xl border border-line bg-card p-3 shadow-lift">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                Choose restaurant &amp; table
              </p>
              <div className="space-y-3">
                {venues.map((v) => (
                  <div key={v.branchId}>
                    <div className="text-[12px] font-semibold text-ink">{v.businessName}</div>
                    <div className="text-[11px] text-muted">{v.branchName}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {v.tables.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelected({ code: t.id, branchId: v.branchId });
                            setPickerOpen(false);
                          }}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                            selected.code === t.id
                              ? 'border-bottle bg-bottle text-paper'
                              : 'border-line bg-paper text-ink hover:border-ink/40'
                          }`}
                        >
                          {t.number}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
