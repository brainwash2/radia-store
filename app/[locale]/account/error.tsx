'use client';

import { useEffect } from 'react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';

export default function AccountError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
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
      <p className="mt-2 text-sm">Impossible de charger cette page. L’équipe a été notifiée.</p>
      <div className="mt-4 flex gap-2">
        <Button onClick={reset} variant="outline">Réessayer</Button>
        <Button asChild>
          <Link href="/account">Mon compte</Link>
        </Button>
      </div>
    </div>
  );
}
