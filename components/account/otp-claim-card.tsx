'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { requestPhoneOtpAction, verifyPhoneOtpAction } from '@/lib/actions/customer-account';

const ERROR_MESSAGES: Record<string, string> = {
  invalid_input: 'Numéro invalide.',
  invalid_phone: 'Numéro de téléphone algérien invalide (ex. 0555123456).',
  rate_limited: 'Trop de tentatives. Réessayez dans quelques minutes.',
  phone_already_claimed: 'Ce numéro est déjà vérifié sur un autre compte.',
  sms_gateway_not_configured: 'L’envoi de SMS n’est pas encore activé. Contactez le support.',
  code_expired: 'Code expiré. Demandez-en un nouveau.',
  too_many_attempts: 'Trop d’essais pour ce code. Demandez-en un nouveau.',
  invalid_code: 'Code incorrect.',
  otp_request_failed: 'Une erreur est survenue. Réessayez.',
  otp_verify_failed: 'Une erreur est survenue. Réessayez.',
};

export function OtpClaimCard({ initialPhone }: { initialPhone: string }) {
  const [phone, setPhone] = useState(initialPhone);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const requestCode = () => {
    startTransition(async () => {
      const result = await requestPhoneOtpAction({ phone });
      if (!result.ok) {
        toast.error(ERROR_MESSAGES[result.error] ?? result.error);
        return;
      }
      setStep('code');
      setDevCode(result.data.devCode ?? null);
      toast.success('Code envoyé.');
    });
  };

  const verifyCode = () => {
    startTransition(async () => {
      const result = await verifyPhoneOtpAction({ phone, code });
      if (!result.ok) {
        toast.error(ERROR_MESSAGES[result.error] ?? result.error);
        return;
      }
      if (result.data.claimedCount > 0) {
        toast.success(
          `Téléphone vérifié. ${result.data.claimedCount} commande${result.data.claimedCount > 1 ? 's' : ''} rattachée${result.data.claimedCount > 1 ? 's' : ''} à votre compte : ${result.data.claimedPublicIds.join(', ')}.`,
          { duration: 10000 },
        );
      } else {
        toast.success('Téléphone vérifié.');
      }
    });
  };

  return (
    <div className="rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
      <h2 className="font-serif text-xl">Vérifier mon téléphone</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Vérifiez le numéro utilisé lors de vos commandes passées en tant qu’invité pour les retrouver ici.
      </p>

      <div className="mt-4 max-w-sm space-y-3">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Numéro de téléphone</span>
          <Input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0555123456" disabled={step === 'code' || pending} />
        </label>

        {step === 'phone' ? (
          <Button type="button" onClick={requestCode} disabled={pending || phone.trim().length < 9}>
            {pending ? 'Envoi…' : 'Recevoir le code'}
          </Button>
        ) : (
          <>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Code reçu</span>
              <Input type="text" inputMode="numeric" dir="ltr" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" maxLength={6} />
              {devCode ? (
                <span className="block text-xs text-muted-foreground">
                  Mode développement — code : <span className="font-mono">{devCode}</span> (SMS non encore activé, Step 12).
                </span>
              ) : null}
            </label>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setStep('phone')} disabled={pending}>Retour</Button>
              <Button type="button" onClick={verifyCode} disabled={pending || code.length !== 6}>{pending ? 'Vérification…' : 'Vérifier'}</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
