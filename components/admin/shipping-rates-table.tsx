'use client';

import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { bulkUpdateShippingRatesAction, setWilayaActiveAction } from '@/lib/actions/admin-shipping';
import type { AdminShippingRow } from '@/lib/admin/shipping';

type Draft = { homeFee: string; deskFee: string };

export function ShippingRatesTable({ rows }: { rows: AdminShippingRow[] }) {
  const [drafts, setDrafts] = useState<Record<number, Draft>>(() =>
    Object.fromEntries(rows.map((r) => [r.wilayaCode, { homeFee: String(r.homeFee ?? ''), deskFee: String(r.deskFee ?? '') }])),
  );
  const [pending, startTransition] = useTransition();
  const [togglingCode, setTogglingCode] = useState<number | null>(null);

  const dirtyCodes = useMemo(
    () =>
      rows
        .filter((r) => {
          const d = drafts[r.wilayaCode];
          return d && (d.homeFee !== String(r.homeFee ?? '') || d.deskFee !== String(r.deskFee ?? ''));
        })
        .map((r) => r.wilayaCode),
    [rows, drafts],
  );

  const setDraft = (code: number, field: keyof Draft, value: string) => {
    setDrafts((prev) => ({ ...prev, [code]: { ...prev[code], [field]: value } }));
  };

  const saveAll = () => {
    const payload = dirtyCodes
      .map((code) => {
        const d = drafts[code];
        const homeFee = Number(d.homeFee);
        const deskFee = Number(d.deskFee);
        if (!Number.isFinite(homeFee) || !Number.isFinite(deskFee) || homeFee <= 0 || deskFee <= 0) return null;
        return { wilayaCode: code, homeFee, deskFee };
      })
      .filter((r): r is { wilayaCode: number; homeFee: number; deskFee: number } => r !== null);

    if (payload.length === 0) {
      toast.error('Aucune modification valide à enregistrer.');
      return;
    }

    startTransition(async () => {
      const result = await bulkUpdateShippingRatesAction({ rows: payload });
      if (result.ok) {
        toast.success(`${payload.length} wilaya${payload.length > 1 ? 's' : ''} mise${payload.length > 1 ? 's' : ''} à jour.`);
      } else {
        toast.error('Échec de l’enregistrement.');
      }
    });
  };

  const toggleActive = (code: number, nextActive: boolean) => {
    setTogglingCode(code);
    startTransition(async () => {
      const result = await setWilayaActiveAction({ wilayaCode: code, isActive: nextActive });
      if (!result.ok) toast.error('Échec de la mise à jour.');
      setTogglingCode(null);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {dirtyCodes.length > 0 ? `${dirtyCodes.length} ligne${dirtyCodes.length > 1 ? 's' : ''} modifiée${dirtyCodes.length > 1 ? 's' : ''}` : 'Aucune modification'}
        </p>
        <Button type="button" onClick={saveAll} disabled={pending || dirtyCodes.length === 0}>
          {pending ? 'Enregistrement…' : 'Enregistrer les modifications'}
        </Button>
      </div>

      <div className="max-h-[70vh] overflow-y-auto overflow-x-auto rounded-md border border-border bg-card shadow-sm">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
              <th className="p-3">Wilaya</th>
              <th className="p-3">Domicile (DA)</th>
              <th className="p-3">Point relais (DA)</th>
              <th className="p-3">Active</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const draft = drafts[r.wilayaCode];
              const rowDirty = dirtyCodes.includes(r.wilayaCode);
              return (
                <tr key={r.wilayaCode} className={rowDirty ? 'bg-amber-50 dark:bg-amber-950/30' : undefined}>
                  <td className="whitespace-nowrap p-2 font-medium">{r.wilayaCode} — {r.nameFr}</td>
                  <td className="p-2">
                    <Input type="number" min={1} className="h-9 w-28" value={draft?.homeFee ?? ''} onChange={(e) => setDraft(r.wilayaCode, 'homeFee', e.target.value)} />
                  </td>
                  <td className="p-2">
                    <Input type="number" min={1} className="h-9 w-28" value={draft?.deskFee ?? ''} onChange={(e) => setDraft(r.wilayaCode, 'deskFee', e.target.value)} />
                  </td>
                  <td className="p-2">
                    <Button
                      type="button"
                      variant={r.isActive ? 'outline' : 'default'}
                      size="sm"
                      disabled={pending && togglingCode === r.wilayaCode}
                      onClick={() => toggleActive(r.wilayaCode, !r.isActive)}
                    >
                      {r.isActive ? 'Désactiver' : 'Activer'}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
