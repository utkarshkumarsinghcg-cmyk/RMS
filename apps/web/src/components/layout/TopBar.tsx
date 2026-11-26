'use client';

import React, { useState } from 'react';
import { Menu, MapPin, ChevronDown, Bell, ShieldCheck } from 'lucide-react';
import { SystemRoles } from '@rms/constants';
import { useToast } from '@/components/ui/Toast';

export interface TopBarProps {
  onToggleSidebar: () => void;
  currentBranch?: string;
  availableBranches?: { id: string; name: string }[];
  onSelectBranch?: (branchId: string) => void;
}

export function TopBar({
  onToggleSidebar,
  currentBranch: initialBranch = 'Main Branch (Downtown)',
  availableBranches: initialBranches = [
    { id: '1', name: 'Main Branch (Downtown)' },
    { id: '2', name: 'Airport Express Outlet' },
  ],
}: TopBarProps) {
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [currentBranch, setCurrentBranch] = useState(initialBranch);
  const { toast } = useToast();

  const handleSwitchBranch = async (branch: { id: string; name: string }) => {
    try {
      setCurrentBranch(branch.name);
      setIsBranchDropdownOpen(false);

      await fetch('http://localhost:5000/api/v1/branches/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branchId: branch.id }),
        credentials: 'include',
      });

      toast({
        type: 'success',
        title: 'Branch Switched',
        message: `Now operating in ${branch.name}`,
      });
    } catch {
      // Optimistic switch
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 lg:px-8 flex items-center justify-between shadow-xs">
      {/* Left: Mobile Toggle & Context */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Branch Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-brand-600" />
            <span className="truncate max-w-[150px] sm:max-w-xs">{currentBranch}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isBranchDropdownOpen && (
            <div className="absolute left-0 mt-1.5 w-60 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95">
              <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Select Active Branch
              </div>
              {initialBranches.map((branch) => (
                <button
                  key={branch.id}
                  onClick={() => handleSwitchBranch(branch)}
                  className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700 flex items-center justify-between transition-colors"
                >
                  <span>{branch.name}</span>
                  {branch.name === currentBranch && (
                    <span className="w-2 h-2 rounded-full bg-brand-600" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Notifications & User Profile */}
      <div className="flex items-center gap-3">
        <button
          className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 relative transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-600 ring-2 ring-white" />
        </button>

        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-slate-800 text-white font-semibold text-xs flex items-center justify-center">
            JD
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-semibold text-slate-800 leading-tight">John Doe</span>
            <div className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              <span className="text-[11px] text-slate-500 font-medium capitalize">
                {SystemRoles.OWNER}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
