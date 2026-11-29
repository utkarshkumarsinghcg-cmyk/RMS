import React from 'react';
import Link from 'next/link';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/login" className="inline-flex items-center gap-3 mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="RMS Logo"
            className="w-12 h-12 rounded-2xl shadow-md border border-slate-200"
          />
          <div className="text-left">
            <span className="font-extrabold text-xl text-slate-900 tracking-tight block leading-tight">RMS Restaurant</span>
            <span className="text-[11px] font-bold text-sky-600 tracking-wider uppercase">Enterprise Suite</span>
          </div>
        </Link>
        <p className="text-xs text-slate-500 font-medium">Multi-tenant Restaurant, Hotel, and Café Management</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm rounded-2xl border border-slate-200 sm:px-10">
          {children}
        </div>
      </div>
    </div>
  );
}
