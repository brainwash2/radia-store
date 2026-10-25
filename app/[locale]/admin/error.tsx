'use client';

import { useEffect } from 'react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    fetch('/api/log-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: error.message, digest: error.digest, path: window.location.pathname }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <div className="rounded-md border border-destructive/50 bg-destructive/10 p-6 text-destructive">
      <h2 className="font-serif text-xl font-semibold">Erreur</h2>
      <p className="mt-2 text-sm">Un problème est survenu sur cette page d’administration. L’équipe a été notifiée.</p>
      {error.digest ? <p className="mt-1 font-mono text-xs opacity-70">réf. {error.digest}</p> : null}
      <div className="mt-4 flex gap-2">
        <Button onClick={reset} variant="outline">Réessayer</Button>
        <Button asChild>
          <Link href="/admin">Tableau de bord</Link>
        </Button>
      </div>
    </div>
  );
}
