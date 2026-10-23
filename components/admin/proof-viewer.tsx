'use client';

import { useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import type { ProofLink } from '@/lib/admin/types';
import { PROOF_URL_TTL_SECONDS } from '@/lib/admin/types';

/**
 * Shows a BaridiMob payment proof through a short-lived signed URL (created on the
 * server when the page was rendered). The bucket stays private; the link expires
 * after PROOF_URL_TTL_SECONDS, so an old tab shows a "reload" hint instead of a broken image.
 */
export function ProofViewer({ proof }: { proof: ProofLink | null }) {
  const [broken, setBroken] = useState(false);
  const minutes = Math.round(PROOF_URL_TTL_SECONDS / 60);

  if (proof === null) {
    return <p className="text-sm text-muted-foreground">Aucun justificatif envoyé.</p>;
  }
  if (proof.url === null) {
    return (
      <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        {proof.error === 'invalid_path'
          ? 'Ce justificatif n’appartient pas à cette commande : il ne peut pas être affiché ni approuvé.'
          : 'Impossible de générer le lien du justificatif. Rechargez la page.'}
      </p>
    );
  }

  const url = proof.url;

  if (proof.kind === 'pdf' || (proof.kind === 'unknown' && broken)) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium hover:bg-secondary"
      >
        <FileText className="h-4 w-4" />
        Ouvrir le justificatif (nouvel onglet)
        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
      </a>
    );
  }

  if (broken) {
    return (
      <p className="rounded-md border border-border bg-secondary p-3 text-sm">
        Le lien a expiré (valable {minutes} min). Rechargez la page pour afficher le justificatif.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-md border border-border bg-secondary">
        {/* Plain <img>: a signed URL of a private bucket is not an allowed next/image remote pattern. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Justificatif de paiement envoyé par le client"
          className="mx-auto max-h-80 w-auto object-contain"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      </a>
      <p className="text-xs text-muted-foreground">
        Cliquez pour agrandir. Lien sécurisé valable {minutes} minutes.
      </p>
    </div>
  );
}
