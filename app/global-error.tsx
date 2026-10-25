'use client';

import { useEffect } from 'react';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    fetch('/api/log-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: error.message, digest: error.digest, path: 'root-layout' }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <html lang="fr">
      <body style={{ fontFamily: 'sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
        <h1>RadiaStore est momentanément indisponible</h1>
        <p>Veuillez réessayer dans quelques instants.</p>
        <button onClick={reset} style={{ marginTop: '1rem', padding: '0.5rem 1.5rem' }}>
          Réessayer
        </button>
      </body>
    </html>
  );
}
