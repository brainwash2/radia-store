/**
 * Maps the error messages raised by the Step 7 RPCs (migration 0019) to stable
 * error codes and French messages. Pure module (no server-only) so it can be
 * unit-tested and reused by the Chargily webhook.
 */

export type AdminErrorCode =
  | 'unauthorized'
  | 'invalid_input'
  | 'not_found'
  | 'illegal_transition'
  | 'stale_status'
  | 'payment_not_verified'
  | 'no_proof'
  | 'invalid_proof_path'
  | 'proof_changed'
  | 'not_reviewable'
  | 'reason_required'
  | 'forbidden'
  | 'amount_mismatch'
  | 'server_error';

export type MappedAdminError = { code: AdminErrorCode; message: string };

const RPC_ERRORS: ReadonlyArray<readonly [token: string, error: MappedAdminError]> = [
  ['illegal_transition', { code: 'illegal_transition', message: 'Ce changement de statut n’est pas autorisé.' }],
  ['stale_status', { code: 'stale_status', message: 'La commande a changé entre-temps. Rechargez la page.' }],
  ['payment_not_verified', { code: 'payment_not_verified', message: 'Le paiement n’est pas encore vérifié : confirmation impossible.' }],
  ['invalid_proof_path', { code: 'invalid_proof_path', message: 'Le justificatif n’appartient pas à cette commande.' }],
  ['proof_changed', { code: 'proof_changed', message: 'Le client a remplacé le justificatif pendant que vous le consultiez. Rechargez la page.' }],
  ['no_proof', { code: 'no_proof', message: 'Aucun justificatif n’a été envoyé.' }],
  ['not_reviewable', { code: 'not_reviewable', message: 'Ce paiement n’est plus en attente de vérification.' }],
  ['reason_required', { code: 'reason_required', message: 'Un motif de rejet (3 caractères minimum) est obligatoire.' }],
  ['order_not_found', { code: 'not_found', message: 'Commande introuvable.' }],
  ['payment_not_found', { code: 'not_found', message: 'Paiement introuvable.' }],
  ['amount_mismatch', { code: 'amount_mismatch', message: 'Le montant reçu ne correspond pas à la commande.' }],
  ['forbidden', { code: 'forbidden', message: 'Action réservée aux administrateurs.' }],
];

export function mapAdminRpcError(message: string): MappedAdminError {
  for (const [token, mapped] of RPC_ERRORS) {
    if (message.includes(token)) return mapped;
  }
  return { code: 'server_error', message: 'Une erreur est survenue. Réessayez.' };
}
