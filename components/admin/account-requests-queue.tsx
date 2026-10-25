'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/admin/format';
import { resolveAccountRequestAction } from '@/lib/actions/admin-users';
import type { PendingAccountRequest } from '@/lib/admin/users';

export function AccountRequestsQueue({ requests }: { requests: PendingAccountRequest[] }) {
  const [pending, startTransition] = useTransition();

  const resolve = (id: string, status: 'done' | 'rejected') => {
    startTransition(async () => {
      const result = await resolveAccountRequestAction({ requestId: id, status });
      if (!result.ok) toast.error('Échec de la mise à jour.');
      else toast.success(status === 'done' ? 'Demande marquée traitée.' : 'Demande rejetée.');
    });
  };

  if (requests.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucune demande de suppression ou d’export en attente.</p>;
  }

  return (
    <ul className="divide-y divide-border">
      {requests.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p className="text-sm font-medium">{r.type === 'deletion' ? 'Suppression de compte' : 'Export des données'} — {r.profileName}</p>
            <p className="text-xs text-muted-foreground">{r.profileEmail} · {formatDateTime(r.createdAt)}</p>
            {r.note ? <p className="mt-1 text-xs text-muted-foreground">« {r.note} »</p> : null}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => resolve(r.id, 'rejected')}>Rejeter</Button>
            <Button type="button" size="sm" disabled={pending} onClick={() => resolve(r.id, 'done')}>Marquer traité</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
