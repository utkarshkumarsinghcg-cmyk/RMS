export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-light">
      <div className="flex items-center gap-3 text-slate-600">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
        <span className="text-sm font-medium">Loading…</span>
      </div>
    </div>
  );
}
