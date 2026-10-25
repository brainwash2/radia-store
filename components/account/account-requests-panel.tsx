'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { fileAccountRequestAction } from '@/lib/actions/customer-account';

export function AccountRequestsPanel() {
  const [filed, setFiled] = useState<'deletion' | 'export' | null>(null);
  const [pending, startTransition] = useTransition();

  const file = (type: 'deletion' | 'export') => {
    startTransition(async () => {
      const result = await fileAccountRequestAction(type);
      if (result.ok) {
        setFiled(type);
        toast.success(type === 'deletion' ? 'Demande de suppression enregistrée. Notre équipe la traitera sous peu.' : 'Demande d’export enregistrée. Vos données vous seront envoyées par e-mail.');
      } else if (result.error === 'already_pending') {
        toast.info('Une demande est déjà en cours pour cette action.');
      } else {
        toast.error('Une erreur est survenue.');
      }
    });
  };

  return (
    <div className="max-w-xl rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
      <h2 className="font-serif text-lg">Mes données</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Conformément à la loi 18-05, vous pouvez demander une copie de vos données ou la suppression de votre compte.
        Ces demandes sont traitées manuellement par notre équipe.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => file('export')} disabled={pending || filed === 'export'}>Exporter mes données</Button>
        <Button type="button" variant="outline" className="text-destructive" onClick={() => file('deletion')} disabled={pending || filed === 'deletion'}>Supprimer mon compte</Button>
      </div>
    </div>
  );
}
