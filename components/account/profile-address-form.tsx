'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { updateProfileAddressAction } from '@/lib/actions/customer-account';
import type { WilayaOption } from '@/lib/geo/wilayas';

const SELECT_CLASS = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm';

type Initial = { fullName: string; wilayaCode: number | null; commune: string; addressLine: string; deliveryType: 'home' | 'desk' };

export function ProfileAddressForm({ wilayas, initial }: { wilayas: WilayaOption[]; initial: Initial }) {
  const [fullName, setFullName] = useState(initial.fullName);
  const [wilayaCode, setWilayaCode] = useState(initial.wilayaCode ? String(initial.wilayaCode) : '');
  const [commune, setCommune] = useState(initial.commune);
  const [addressLine, setAddressLine] = useState(initial.addressLine);
  const [deliveryType, setDeliveryType] = useState<'home' | 'desk'>(initial.deliveryType);
  const [pending, startTransition] = useTransition();

  const save = () => {
    startTransition(async () => {
      const result = await updateProfileAddressAction({ fullName, wilayaCode: Number(wilayaCode), commune, addressLine, deliveryType });
      if (result.ok) toast.success('Adresse enregistrée.');
      else toast.error('Impossible d’enregistrer. Vérifiez les champs.');
    });
  };

  const valid = fullName.trim().length > 0 && wilayaCode !== '' && commune.trim().length > 0 && addressLine.trim().length > 0;

  return (
    <div className="max-w-xl space-y-4 rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Nom complet</span>
        <Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Wilaya</span>
        <select className={SELECT_CLASS} value={wilayaCode} onChange={(e) => setWilayaCode(e.target.value)}>
          <option value="">Sélectionner…</option>
          {wilayas.map((w) => (
            <option key={w.code} value={w.code}>{w.code} — {w.nameFr}</option>
          ))}
        </select>
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Commune</span>
        <Input value={commune} onChange={(e) => setCommune(e.target.value)} maxLength={120} />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Adresse</span>
        <Input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} maxLength={300} />
      </label>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Mode de livraison préféré</legend>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="deliveryType" checked={deliveryType === 'home'} onChange={() => setDeliveryType('home')} />
            Domicile
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="deliveryType" checked={deliveryType === 'desk'} onChange={() => setDeliveryType('desk')} />
            Point relais
          </label>
        </div>
      </fieldset>

      <Button type="button" onClick={save} disabled={pending || !valid}>{pending ? 'Enregistrement…' : 'Enregistrer'}</Button>
    </div>
  );
}
