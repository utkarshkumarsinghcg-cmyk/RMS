'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen">
        <div className="min-h-screen flex items-center justify-center px-6">
          <div className="max-w-md text-center">
            <p className="text-sm font-semibold text-red-600">Application error</p>
            <h1 className="mt-2 text-2xl font-bold">RMS could not load</h1>
            <p className="mt-2 text-sm text-slate-600">A critical error occurred. Retrying usually fixes transient issues.</p>
            <button
              type="button"
              onClick={reset}
              className="mt-6 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
