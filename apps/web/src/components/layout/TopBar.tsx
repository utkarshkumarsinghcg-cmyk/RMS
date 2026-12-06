'use client';

import React, { useState } from 'react';
import { Menu, MapPin, ChevronDown, Bell, ShieldCheck, LogOut } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';

export interface TopBarProps {
  onToggleSidebar: () => void;
}

export function TopBar({ onToggleSidebar }: TopBarProps) {
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const { toast } = useToast();
  const { user, scope, branches, activeBranch, switchBranch, logout } = useAuth();

  const currentBranchName = activeBranch?.name || 'No Active Branch';
  const initials = (user?.name || user?.email || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleSwitchBranch = async (branch: { id: string; name: string }) => {
    if (branch.id === activeBranch?.id) {
      setIsBranchDropdownOpen(false);
      return;
    }

    setIsSwitching(true);
    setIsBranchDropdownOpen(false);
    try {
      await switchBranch(branch.id);
      toast({
        type: 'success',
        title: 'Branch Switched',
        message: `Now operating in ${branch.name}`,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Branch Switch Failed',
        message: err?.message || 'Unable to switch active branch',
      });
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 lg:px-8 flex items-center justify-between shadow-xs">
      {/* Left: Mobile Toggle & Context */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Branch Selector Dropdown */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={isBranchDropdownOpen}
            aria-haspopup="listbox"
            disabled={isSwitching || branches.length === 0}
            onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <MapPin className="w-3.5 h-3.5 text-brand-600" />
            <span className="truncate max-w-[150px] sm:max-w-xs">
              {isSwitching ? 'Switching...' : currentBranchName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isBranchDropdownOpen && (
            <div
              role="listbox"
              aria-label="Available branches"
              className="absolute left-0 mt-1.5 w-64 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95"
            >
              <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Select Active Branch
              </div>
              {branches.map((branch) => {
                const isSelected = branch.id === activeBranch?.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSwitchBranch(branch)}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700 flex items-center justify-between transition-colors"
                  >
                    <span className="truncate">{branch.name}</span>
                    {isSelected && <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Notifications, User Profile & Sign Out */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Notifications"
          className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 relative transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-slate-800 text-white font-semibold text-xs flex items-center justify-center">
            {initials || 'U'}
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-bold text-slate-800 leading-tight">
              {user?.name || 'Authenticated Staff'}
            </span>
            <div className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              <span className="text-[11px] text-slate-500 font-bold capitalize">
                {(scope?.role || 'staff').replace(/_/g, ' ')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
            className="ml-1 p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
