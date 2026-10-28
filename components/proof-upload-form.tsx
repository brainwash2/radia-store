'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Upload, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createProofUploadUrl, confirmProofUpload } from '@/lib/actions/baridimob';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Props = { publicId: string; token: string };

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_SIZE = 5 * 1024 * 1024;

export function ProofUploadForm({ publicId, token }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (f && !ALLOWED_TYPES.includes(f.type)) {
      toast.error('Format non accepté. Utilisez une image (JPEG, PNG, WebP) ou un PDF.');
      e.target.value = '';
      return;
    }
    if (f && f.size > MAX_SIZE) {
      toast.error('Fichier trop volumineux (5 Mo max).');
      e.target.value = '';
      return;
    }
    setFile(f);
  };

  const upload = () => {
    if (!file) return;
    startTransition(async () => {
      const signed = await createProofUploadUrl(publicId, file.type, token);
      if (!signed.ok) {
        toast.error(signed.error);
        return;
      }
      const supabase = getSupabaseBrowserClient();
      const { error: uploadError } = await supabase.storage
        .from('payment-proofs')
        .uploadToSignedUrl(signed.path, signed.token, file);
      if (uploadError) {
        toast.error('Envoi impossible. Réessayez.');
        return;
      }
      const confirmed = await confirmProofUpload(publicId, signed.path, token);
      if (!confirmed.ok) {
        toast.error(confirmed.error);
        return;
      }
      setDone(true);
      toast.success('Justificatif envoyé. Nous le vérifions sous peu.');
    });
  };

  if (done) {
    return (
      <div data-proof-upload-form data-proof-upload-done className="rounded-md border border-[#25D366]/30 bg-[#25D366]/5 p-5 text-center">
        <Check className="mx-auto h-6 w-6 text-[#1ca853]" />
        <p className="mt-2 text-sm font-medium">Justificatif envoyé avec succès.</p>
        <p className="mt-1 text-xs text-muted-foreground">Notre équipe le vérifie et confirmera votre commande.</p>
      </div>
    );
  }

  return (
    <div data-proof-upload-form className="rounded-md border border-border bg-card p-5 shadow-sm">
      <h2 className="font-serif text-lg">Envoyer le justificatif BaridiMob</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Capture d’écran ou photo du reçu de virement (JPEG, PNG, WebP ou PDF — 5 Mo max).
      </p>
      <input
        type="file"
        name="proofFile"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleFile}
        className="mt-4 block w-full text-sm"
      />
      <Button type="button" className="mt-4" onClick={upload} disabled={!file || pending}>
        <Upload className="me-2 h-4 w-4" />
        {pending ? 'Envoi…' : 'Envoyer le justificatif'}
      </Button>
    </div>
  );
}
