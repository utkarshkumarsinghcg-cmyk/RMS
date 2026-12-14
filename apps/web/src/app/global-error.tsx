'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#13251F',
          color: '#FBF9F3',
          fontFamily: 'Georgia, "Times New Roman", serif',
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: 420, textAlign: 'center' }}>
          <div style={{ fontSize: 11, letterSpacing: '0.28em', textTransform: 'uppercase', opacity: 0.5 }}>
            Mise · in place
          </div>
          <h1 style={{ margin: '18px 0 8px', fontSize: 34, fontWeight: 400, lineHeight: 1.05 }}>
            The whole service went quiet.
          </h1>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, opacity: 0.65 }}>
            {error.message || 'A fatal error interrupted the app. Reloading usually brings everything back.'}
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 22,
              height: 36,
              padding: '0 16px',
              borderRadius: 8,
              border: '1px solid #C6861F',
              background: '#C6861F',
              color: '#20180A',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reload Mise
          </button>
        </div>
      </body>
    </html>
  );
}
