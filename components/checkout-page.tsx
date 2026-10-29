"use client";
import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@/i18n/routing";
import { useLocale, useTranslations } from "next-intl";
import { BadgeDollarSign, Check, CreditCard, Lock, MapPin, MessageCircle, Truck } from "lucide-react";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/validation/checkout";
import { createOrderAction, type CheckoutState } from "@/lib/actions/checkout";
import { createChargilyCheckoutAction } from "@/lib/actions/chargily";
import { useCartStore } from "@/lib/cart-store";
import { formatPrice, isValidAlgerianPhone } from "@/lib/format";
import type { Wilaya } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type PaymentMethod = CheckoutFormValues["paymentMethod"];
type Keys = Record<PaymentMethod, string>;
type ResolvedLine = { variantId: string; quantity: number; name: string; price: number; size: string };
type VariantRow = { id: string; size: string; products: { name_fr: string; price: number; sale_price: number | null } };

const INITIAL: CheckoutState = { ok: false };
const METHODS: readonly PaymentMethod[] = ["chargily", "whatsapp", "cod"];
const ICONS = { chargily: CreditCard, whatsapp: MessageCircle, cod: BadgeDollarSign } as const;

const COPY = {
  fr: { payment: "Paiement", recommended: "Recommandé", secureBadge: "Transaction sécurisée, sans stockage de vos données bancaires.", redirecting: "Redirection en cours…", serverChecked: "Prix et livraison vérifiés côté serveur.", methods: { chargily: { title: "Carte CIB / Edahabia", desc: "Paiement en ligne sécurisé via Chargily Pay.", cta: "Payer par carte" }, whatsapp: { title: "Commander via WhatsApp", desc: "Nous enregistrons votre commande, puis vous êtes redirigé vers WhatsApp pour la confirmer avec nous.", cta: "Commander via WhatsApp" }, cod: { title: "Paiement à la livraison", desc: "Payez en espèces à la réception de votre colis. Aucun paiement en ligne requis.", cta: "Confirmer la commande" } } },
  ar: { payment: "طريقة الدفع", recommended: "موصى به", secureBadge: "معاملة آمنة، دون تخزين بياناتك البنكية.", redirecting: "جارٍ التحويل…", serverChecked: "يتم التحقق من الأسعار والتوصيل على الخادم.", methods: { chargily: { title: "البطاقة البنكية (CIB / الذهبية)", desc: "دفع إلكتروني آمن عبر Chargily Pay.", cta: "الدفع بالبطاقة" }, whatsapp: { title: "الطلب عبر واتساب", desc: "نسجّل طلبك ثم نحوّلك إلى واتساب لتأكيده معنا.", cta: "اطلب عبر واتساب" }, cod: { title: "الدفع عند الاستلام", desc: "ادفع نقداً عند استلام طردك. لا حاجة للدفع عبر الإنترنت.", cta: "تأكيد الطلب" } } },
} as const;

function makeKeys(): Keys { return { chargily: crypto.randomUUID(), whatsapp: crypto.randomUUID(), cod: crypto.randomUUID() }; }

export function CheckoutPage({ wilayas }: { wilayas: Wilaya[] }) {
  const t = useTranslations("Checkout");
  const copy = COPY[useLocale() === "ar" ? "ar" : "fr"];
  const router = useRouter();
  const { lines, clear } = useCartStore();
  const [state, formAction, actionPending] = useActionState(createOrderAction, INITIAL);
  const [, startSubmit] = useTransition();
  const [redirecting, startRedirect] = useTransition();
  const [keys, setKeys] = useState<Keys | null>(null);
  const [resolved, setResolved] = useState<ResolvedLine[]>([]);
  const [shipping, setShipping] = useState<number | null>(null);
  const [placed, setPlaced] = useState(false);
  const handled = useRef<string | null>(null);

  const { register, watch, setValue, formState: { errors } } = useForm<CheckoutFormValues>({ resolver: zodResolver(checkoutSchema), defaultValues: { customerName: "", phone: "", wilayaCode: undefined as unknown as number, commune: "", address: "", deliveryType: "home", note: "", paymentMethod: "chargily", items: [], honeypot: "" }, mode: "onBlur" });

  const wilayaCode = watch("wilayaCode"); const deliveryType = watch("deliveryType"); const paymentMethod = watch("paymentMethod"); const busy = actionPending || redirecting;

  useEffect(() => { setKeys(makeKeys()); }, []);
  useEffect(() => { setValue("items", lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), { shouldValidate: true }); }, [lines, setValue]);

  useEffect(() => {
    if (lines.length === 0) return;
    const supabase = getSupabaseBrowserClient();
    (async () => {
      const { data } = await supabase.from("product_variants").select("id, size, products!inner(name_fr, price, sale_price)").in("id", lines.map((l) => l.variantId));
      if (!data) return;
      const map = new Map((data as unknown as VariantRow[]).map((r) => [r.id, r]));
      setResolved(lines.map((l) => { const r = map.get(l.variantId); return { variantId: l.variantId, quantity: l.quantity, size: r?.size ?? "", name: r?.products.name_fr ?? l.variantId.slice(0, 8), price: r ? (r.products.sale_price ?? r.products.price) : 0 }; }));
    })();
  }, [lines]);

  useEffect(() => {
    const code = Number(wilayaCode); if (!code || !deliveryType) { setShipping(null); return; }
    let cancelled = false;
    getSupabaseBrowserClient().rpc("get_shipping_fee", { p_wilaya_code: code, p_delivery_type: deliveryType }).then(({ data, error }: { data: unknown; error: unknown }) => { if (!cancelled) setShipping(!error && typeof data === "number" ? data : null); });
    return () => { cancelled = true; };
  }, [wilayaCode, deliveryType]);

  const subtotal = useMemo(() => resolved.reduce((a, r) => a + r.price * r.quantity, 0), [resolved]);
  const total = subtotal + (shipping ?? 0);

  useEffect(() => { if (!placed && lines.length === 0) router.replace("/cart"); }, [placed, lines.length, router]);

  useEffect(() => {
    if (!state.ok || !state.token || !state.publicId) return;
    if (handled.current === state.publicId) return;
    handled.current = state.publicId;
    setPlaced(true);
    const token = state.token;
    const confirmation = `/order-confirmation?t=${encodeURIComponent(token)}`;

    if (state.paymentMethod === "whatsapp" && state.whatsappUrl) { clear(); window.location.assign(state.whatsappUrl); return; }
    if (state.paymentMethod === "chargily") { startRedirect(async () => { const result = await createChargilyCheckoutAction(token); clear(); if (result.ok) window.location.assign(result.checkoutUrl); else router.push(`${confirmation}&payment=failed`); }); return; }
    clear();
    router.push(confirmation);
  }, [state, clear, router]);

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); const formData = new FormData(event.currentTarget); startSubmit(() => { formAction(formData); }); };

  if (!keys) return null;
  if (lines.length === 0) return placed ? <p role="status" className="px-4 py-24 text-center text-muted-foreground">{copy.redirecting}</p> : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p><h1 className="font-serif text-4xl">{t("title")}</h1><p className="mt-2 text-muted-foreground">{t("subtitle")}</p></div>

      <form onSubmit={onSubmit} className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <input type="text" {...register("honeypot")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <input type="hidden" name="idempotencyKey" value={keys[paymentMethod]} />
        <input type="hidden" name="items" value={JSON.stringify(lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })))} />
        <input type="hidden" {...register("deliveryType")} />
        <input type="hidden" {...register("paymentMethod")} />

        <div className="space-y-8">
          <section className="rounded-md bg-card p-5 shadow-sm md:p-7">
            <h2 className="mb-6 font-serif text-2xl">{t("customerInfo")}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="space-y-2"><span className="text-sm font-medium">{t("fullName")} *</span><Input {...register("customerName")} placeholder={t("fullNamePlaceholder")} aria-invalid={!!errors.customerName} />{errors.customerName && <p className="text-xs text-destructive">{errors.customerName.message}</p>}</label>
              <label className="space-y-2"><span className="text-sm font-medium">{t("phone")} *</span><Input {...register("phone")} placeholder={t("phonePlaceholder")} type="tel" dir="ltr" aria-invalid={!!errors.phone} />{errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}</label>
              <label className="space-y-2"><span className="text-sm font-medium">{t("wilaya")} *</span><select {...register("wilayaCode", { valueAsNumber: true })} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" aria-invalid={!!errors.wilayaCode}><option value="">{t("selectWilaya")}</option>{wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} - {w.name} / {w.arName}</option>)}</select>{errors.wilayaCode && <p className="text-xs text-destructive">{errors.wilayaCode.message}</p>}</label>
              <label className="space-y-2"><span className="text-sm font-medium">{t("commune")} *</span><Input {...register("commune")} placeholder={t("communePlaceholder")} aria-invalid={!!errors.commune} />{errors.commune && <p className="text-xs text-destructive">{errors.commune.message}</p>}</label>
              <label className="space-y-2 sm:col-span-2"><span className="text-sm font-medium">{t("address")} *</span><textarea {...register("address")} placeholder={t("addressPlaceholder")} className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-3 text-sm" aria-invalid={!!errors.address} />{errors.address && <p className="text-xs text-destructive">{errors.address.message}</p>}</label>
              <div className="sm:col-span-2"><span className="mb-3 block text-sm font-medium">{t("deliveryType")}</span><div className="grid gap-3 sm:grid-cols-2"><DeliveryOption active={deliveryType === "home"} onClick={() => setValue("deliveryType", "home")} icon={<Truck className="h-5 w-5" />} label={t("homeDelivery")} /><DeliveryOption active={deliveryType === "desk"} onClick={() => setValue("deliveryType", "desk")} icon={<MapPin className="h-5 w-5" />} label={t("stopDesk")} /></div></div>
              <label className="space-y-2 sm:col-span-2"><span className="text-sm font-medium">{t("note")}</span><textarea {...register("note")} placeholder={t("notePlaceholder")} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-3 text-sm" /></label>

              <fieldset className="sm:col-span-2">
                <legend className="mb-3 block text-sm font-medium">{copy.payment} *</legend>
                <div className="grid gap-3">
                  {METHODS.map((m) => {
                    const active = paymentMethod === m; const Icon = ICONS[m];
                    return (
                      <label key={m} data-testid={`payment-${m}`} className="block cursor-pointer">
                        <input type="radio" name="payment-choice" value={m} checked={active} onChange={() => setValue("paymentMethod", m, { shouldDirty: true })} className="peer sr-only" />
                        <div className={cn("rounded-md border p-4 transition peer-focus-visible:ring-2 peer-focus-visible:ring-ring", active ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-background hover:border-primary/50")}>
                          <div className="flex items-center gap-3"><Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><span className="flex-1 text-sm font-semibold">{copy.methods[m].title}</span>{m === "chargily" && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">{copy.recommended}</span>}{active && <Check className="h-4 w-4 text-primary" aria-hidden="true" />}</div>
                          <p className="mt-2 text-xs text-muted-foreground">{copy.methods[m].desc}</p>
                          {m === "chargily" && <p className="mt-3 flex items-start gap-2 rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{copy.secureBadge}</p>}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
            {state.error && <p role="alert" className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{state.error}</p>}
            {Object.keys(errors).length > 0 && <p className="mt-2 text-xs text-destructive">{t("fillForm")}</p>}
          </section>

          {paymentMethod === "cod" && (
            <section data-testid="cod-info" className="rounded-md border border-primary/20 bg-primary/5 p-5 md:p-7"><h2 className="flex items-center gap-2 font-serif text-2xl"><BadgeDollarSign className="h-6 w-6 text-primary" aria-hidden="true" />{t("codTitle")}</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("codDesc")}</p></section>
          )}
        </div>

        <aside className="h-fit rounded-md bg-card p-6 shadow-sm lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl">{t("orderSummary")}</h2>
          <div className="mt-5 space-y-3">{resolved.map((item) => <div key={item.variantId} className="flex justify-between gap-3 text-sm"><span className="line-clamp-1 text-muted-foreground">{item.name} · {item.size} × {item.quantity}</span><span>{formatPrice(item.price * item.quantity)}</span></div>)}</div>
          <div className="my-5 border-t border-border" />
          <div className="space-y-3 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">{t("subtotal")}</span><span>{formatPrice(subtotal)}</span></div><div className="flex justify-between"><span className="text-muted-foreground">{t("shipping")}</span><span>{shipping !== null ? formatPrice(shipping) : "—"}</span></div></div>
          <div className="my-5 border-t border-border" />
          <div className="flex justify-between text-lg font-semibold"><span>{t("total")}</span><span className="text-primary">{formatPrice(total)}</span></div>
          <p className="mt-2 text-xs text-muted-foreground">{copy.serverChecked}</p>
          <Button type="submit" className="mt-6 w-full" size="lg" disabled={busy}>{busy ? t("processing") : copy.methods[paymentMethod].cta}</Button>
          {redirecting && <p role="status" className="mt-3 text-center text-xs text-muted-foreground">{copy.redirecting}</p>}
          {watch("phone") && !isValidAlgerianPhone(watch("phone") ?? "") && <p className="mt-2 text-center text-xs text-destructive">{t("invalidPhone")}</p>}
        </aside>
      </form>
    </div>
  );
}

function DeliveryOption({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`flex min-h-14 items-center gap-3 rounded-md border p-4 text-start transition ${active ? "border-primary bg-background ring-1 ring-primary" : "border-border bg-background/50"}`}>{icon}<span className="flex-1 text-sm font-medium">{label}</span>{active && <Check className="h-4 w-4 text-primary" />}</button>;
}
