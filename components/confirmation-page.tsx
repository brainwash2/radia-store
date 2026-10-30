'use client';
import { Suspense, useEffect, useState, useTransition } from 'react';
import { Link } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Copy, CreditCard, MessageCircle, PackageCheck } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { verifyConfirmationToken, getOrderByPublicId, type ConfirmedOrder } from '@/lib/actions/checkout';
import { createChargilyCheckoutAction } from '@/lib/actions/chargily';
import { Button } from '@/components/ui/button';

type ConfirmationState = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; order: ConfirmedOrder };

const COPY = {
  fr: { methods: { cod: 'Paiement à la livraison', chargily: 'Carte CIB / Edahabia', whatsapp: 'Commande via WhatsApp' }, paid: 'Paiement reçu. Merci !', processing: 'Paiement en cours de validation…', failed: "Le paiement n'a pas abouti. Votre commande reste réservée pendant 1 heure.", pay: 'Payer maintenant', payError: "Impossible d'ouvrir le paiement pour le moment. Réessayez dans un instant." },
  ar: { methods: { cod: 'الدفع عند الاستلام', chargily: 'بطاقة CIB / الذهبية', whatsapp: 'الطلب عبر واتساب' }, paid: 'تم استلام الدفع. شكراً !', processing: 'جارٍ التحقق من الدفع…', failed: 'لم تنجح عملية الدفع. طلبك محجوز لمدة ساعة.', pay: 'ادفع الآن', payError: 'تعذّر فتح صفحة الدفع حالياً. أعد المحاولة بعد قليل.' },
} as const;

export function ConfirmationPage() { return <Suspense fallback={<ConfirmationSkeleton />}><ConfirmationPageInner /></Suspense>; }

function ConfirmationPageInner() {
  const t = useTranslations('Confirmation');
  const copy = COPY[useLocale() === 'ar' ? 'ar' : 'fr'];
  const params = useSearchParams();
  const token = params.get('t');
  const orderId = params.get('order');
  const failedParam = params.get('payment') === 'failed' || params.get('status') === 'failed';
  const [state, setState] = useState<ConfirmationState>({ status: 'loading' });
  const [copied, setCopied] = useState(false);
  const [payError, setPayError] = useState(false);
  const [paying, startPay] = useTransition();

  useEffect(() => {
    if (!token && !orderId) { setState({ status: 'invalid' }); return; }
    let cancelled = false; let tries = 0; let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      try {
        const result = token ? await verifyConfirmationToken(token) : await getOrderByPublicId(orderId!);
        if (cancelled) return;
        if (!result.ok) { setState({ status: 'invalid' }); return; }
        setState({ status: 'ready', order: result.order });
        const o = result.order;
        if (o.paymentMethod === 'chargily' && o.paymentStatus === 'pending' && !failedParam && tries < 10) { tries += 1; timer = setTimeout(run, 3000); }
      } catch { if (!cancelled) setState({ status: 'invalid' }); }
    };
    void run();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [token, orderId, failedParam]);

  if (state.status === 'loading') return <ConfirmationSkeleton />;
  if (state.status === 'invalid') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-serif text-3xl">Lien de confirmation invalide ou expiré</h1>
        <p className="mt-3 text-muted-foreground">Nous n’avons pas pu vérifier cette commande. Si vous venez de commander, contactez-nous sur WhatsApp avec votre numéro de commande.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Button asChild variant="outline"><Link href="/">{t('backHome')}</Link></Button><Button asChild><Link href="/shop">{t('continueShopping')}</Link></Button></div>
      </div>
    );
  }

  const { order } = state;
  const copyId = async () => { await navigator.clipboard.writeText(order.publicId); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const pay = () => { if (!token) return; setPayError(false); startPay(async () => { const result = await createChargilyCheckoutAction(token); if (result.ok) window.location.assign(result.checkoutUrl); else setPayError(true); }); };
  const awaitingCardPayment = order.paymentMethod === 'chargily' && order.paymentStatus !== 'paid';

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 md:px-8 md:py-20">
      <div className="text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#e0f3e5] text-[#278044]"><Check className="h-10 w-10" /></div>
        <h1 className="mt-6 font-serif text-4xl">{t('title')}</h1>
        <p className="mt-3 text-muted-foreground">{t('subtitle')}</p>
        <div className="mx-auto mt-6 inline-flex items-center gap-3 rounded-md bg-secondary px-4 py-3"><span className="text-sm text-muted-foreground">{t('orderId')}</span><strong>{order.publicId}</strong><button type="button" onClick={copyId} aria-label={t('copyOrder')}><Copy className="h-4 w-4 text-primary" /></button>{copied && <span className="text-xs text-primary">{t('copied')}</span>}</div>
      </div>

      {order.paymentMethod === 'chargily' && (
        <div data-testid="chargily-status" className="mt-8 rounded-md border border-border bg-card p-6 text-center shadow-sm">
          <CreditCard className="mx-auto h-7 w-7 text-primary" aria-hidden="true" />
          {order.paymentStatus === 'paid' ? (
            <p className="mt-3 font-medium text-emerald-800">{copy.paid}</p>
          ) : (
            <><p role="status" className="mt-3 text-sm">{failedParam || order.paymentStatus === 'failed' ? copy.failed : copy.processing}</p><Button data-testid="retry-chargily" type="button" className="mt-4" onClick={pay} disabled={paying}>{copy.pay}</Button>{payError && <p role="alert" className="mt-3 text-sm text-destructive">{copy.payError}</p>}</>
          )}
        </div>
      )}

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <section className="rounded-md bg-card p-6 shadow-sm"><h2 className="flex items-center gap-2 font-serif text-xl"><PackageCheck className="h-5 w-5 text-primary" />{t('orderSummary')}</h2><div className="mt-5 space-y-3 text-sm">{order.items.map((item, index) => <div key={`${item.name}-${item.size}-${item.color}-${index}`} className="flex justify-between"><span className="text-muted-foreground">{item.name} · {item.size} · {item.color} × {item.quantity}</span></div>)}<div className="border-t border-border pt-3"><div className="flex justify-between font-semibold"><span>{t('total')}</span><span className="text-primary">{formatPrice(order.total)}</span></div></div></div></section>
        <section className="rounded-md bg-card p-6 shadow-sm"><h2 className="font-serif text-xl">{t('customerInfo')}</h2><div className="mt-5 space-y-2 text-sm"><p className="font-medium">{order.name}</p><p className="text-muted-foreground">{order.phone}</p><p className="text-muted-foreground">{order.address}, {order.commune}, {order.wilaya}</p>{order.paymentMethod && <p className="mt-4 flex items-center gap-2 text-primary"><Check className="h-4 w-4" />{copy.methods[order.paymentMethod]}</p>}</div></section>
      </div>

      {order.whatsappUrl && !awaitingCardPayment && (
        <div className="mt-8 rounded-md border border-[#25D366]/30 bg-[#25D366]/5 p-6 text-center"><MessageCircle className="mx-auto h-8 w-8 text-[#1ca853]" /><h2 className="mt-3 font-serif text-xl">{t('whatsappConfirm')}</h2><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{t('whatsappDesc')}</p><a href={order.whatsappUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-12 items-center rounded-md bg-[#128C45] px-6 text-sm font-semibold text-white"><MessageCircle className="me-2 h-4 w-4" />{t('whatsappConfirm')}</a></div>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">{t('estimatedDelivery')}</p><div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Button asChild variant="outline"><Link href="/">{t('backHome')}</Link></Button><Button asChild><Link href="/shop">{t('continueShopping')}</Link></Button></div>
    </div>
  );
}

function ConfirmationSkeleton() { return <div className="mx-auto max-w-3xl px-4 py-14 md:px-8 md:py-20"><div className="flex flex-col items-center space-y-4"><div className="h-20 w-20 rounded-full skeleton-shimmer" /><div className="h-8 w-48 skeleton-shimmer rounded" /><div className="h-4 w-64 skeleton-shimmer rounded" /><div className="h-12 w-56 skeleton-shimmer rounded" /></div><div className="mt-10 grid gap-5 md:grid-cols-2"><div className="h-48 skeleton-shimmer rounded-md" /><div className="h-48 skeleton-shimmer rounded-md" /></div><div className="mt-8 h-40 skeleton-shimmer rounded-md" /></div>; }
// force rebuild
