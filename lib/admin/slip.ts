import type { DeliveryType } from '@/lib/types';
import type { PaymentMethod, PaymentStatus } from '@/lib/orders/transitions';

/**
 * Printable shipping slip helpers (Step 7). Pure module: shared by the print page and the tests.
 * The slip is bilingual (French first, Arabic second): the courier and the customer may read either.
 */

/**
 * What the courier must collect at the door.
 *  - Cash on delivery that is not settled yet: the full total.
 *  - Anything already paid (BaridiMob approved, Chargily paid, COD already settled): nothing.
 *  - Prepaid methods that are NOT paid: nothing is collected by the courier either (the order
 *    should not be shipped at all, the database refuses to confirm it), so we show 0 and the
 *    page shows a warning instead of silently asking for cash.
 */
export function amountToCollect(method: PaymentMethod | null, status: PaymentStatus | null, total: number): number {
  if (method === null || status === null) return total;
  if (method === 'cod' && status !== 'paid' && status !== 'refunded') return total;
  return 0;
}

export type BilingualLabel = { fr: string; ar: string };

export const SLIP_LABELS = {
  title: { fr: 'Bordereau de livraison', ar: 'وصل التسليم' },
  reference: { fr: 'Référence', ar: 'المرجع' },
  date: { fr: 'Date', ar: 'التاريخ' },
  customer: { fr: 'Client', ar: 'الزبون' },
  phone: { fr: 'Téléphone', ar: 'الهاتف' },
  wilaya: { fr: 'Wilaya', ar: 'الولاية' },
  commune: { fr: 'Commune', ar: 'البلدية' },
  address: { fr: 'Adresse', ar: 'العنوان' },
  delivery: { fr: 'Livraison', ar: 'التوصيل' },
  carrier: { fr: 'Transporteur', ar: 'شركة التوصيل' },
  tracking: { fr: 'N° de suivi', ar: 'رقم التتبع' },
  note: { fr: 'Note du client', ar: 'ملاحظة الزبون' },
  article: { fr: 'Article', ar: 'المنتج' },
  size: { fr: 'Taille', ar: 'المقاس' },
  color: { fr: 'Couleur', ar: 'اللون' },
  quantity: { fr: 'Qté', ar: 'الكمية' },
  unitPrice: { fr: 'Prix unitaire', ar: 'سعر الوحدة' },
  lineTotal: { fr: 'Total', ar: 'المجموع' },
  subtotal: { fr: 'Sous-total', ar: 'المجموع الفرعي' },
  shipping: { fr: 'Livraison', ar: 'التوصيل' },
  total: { fr: 'Total commande', ar: 'مجموع الطلبية' },
  payment: { fr: 'Paiement', ar: 'الدفع' },
  toCollect: { fr: 'À encaisser à la livraison', ar: 'المبلغ المطلوب عند الاستلام' },
  alreadyPaid: { fr: 'Déjà payé : rien à encaisser', ar: 'مدفوع مسبقاً : لا شيء للتحصيل' },
  notVerified: { fr: 'Paiement non vérifié : ne pas expédier', ar: 'الدفع غير مؤكد : لا تقم بالشحن' },
  thanks: { fr: 'Merci pour votre commande !', ar: 'شكراً على طلبكم !' },
} as const satisfies Record<string, BilingualLabel>;

export const DELIVERY_TYPE_LABELS: Readonly<Record<DeliveryType, BilingualLabel>> = {
  home: { fr: 'À domicile', ar: 'إلى المنزل' },
  desk: { fr: 'Stop desk (bureau)', ar: 'مكتب التوصيل' },
};

export const PAYMENT_METHOD_SLIP_LABELS: Readonly<Record<PaymentMethod, BilingualLabel>> = {
  cod: { fr: 'Paiement à la livraison', ar: 'الدفع عند الاستلام' },
  manual_baridimob: { fr: 'BaridiMob / CCP', ar: 'بريدي موب / CCP' },
  chargily: { fr: 'Carte (CIB / Edahabia)', ar: 'بطاقة (CIB / الذهبية)' },
};

/** True when the order is prepaid but the money was never verified (the slip must warn). */
export function slipPaymentWarning(method: PaymentMethod | null, status: PaymentStatus | null): boolean {
  if (method === null || status === null) return false;
  return (method === 'manual_baridimob' || method === 'chargily') && status !== 'paid';
}
