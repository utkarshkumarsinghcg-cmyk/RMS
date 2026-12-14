import React from 'react';
import { LogoMark } from '@/components/ui/Logo';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-5">
      <div className="relative">
        <LogoMark size={38} />
        <span className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-saffron animate-pulse-dot" />
      </div>
      <div className="text-center">
        <div className="font-display text-[19px] text-ink">Setting the table</div>
        <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
          Mise · in place
        </div>
      </div>
      <div className="h-px w-24 overflow-hidden bg-line">
        <span className="block h-full w-1/2 animate-[rise_1.2s_ease-in-out_infinite] bg-saffron" />
      </div>
    </div>
  );
}
