"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { BadgeDollarSign, Check, MapPin, Truck } from "lucide-react";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/validation/checkout";
import { createOrderAction, type CheckoutState } from "@/lib/actions/checkout";
import { useCartStore } from "@/lib/cart-store";
import { formatPrice, isValidAlgerianPhone } from "@/lib/format";
import type { Wilaya } from "@/lib/types";
import { getShippingFee } from "@/data/shipping";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const INITIAL: CheckoutState = { ok: false };

type ResolvedLine = { variantId: string; quantity: number; name: string; price: number; image: string; size: string; colorName: string; };
type VariantRow = { id: string; size: string; color_name_fr: string; products: { name_fr: string; price: number; sale_price: number | null; product_images: { path: string }[]; }; };

export function CheckoutPage({ wilayas }: { wilayas: Wilaya[] }) {
  const t = useTranslations("Checkout");
  const router = useRouter();
  const { lines, clear } = useCartStore();
  const [state, formAction, pending] = useActionState(createOrderAction, INITIAL);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [resolved, setResolved] = useState<ResolvedLine[]>([]);
  const [wilayaQuery, setWilayaQuery] = useState("");
  const [placed, setPlaced] = useState(false);

  const { register, watch, setValue, formState: { errors } } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: "", phone: "", wilayaCode: undefined as unknown as number,
      commune: "", address: "", deliveryType: "home", note: "",
      paymentMethod: "cod", items: [], honeypot: "", idempotencyKey,
    },
    mode: "onBlur",
  });

  const wilayaCode = watch("wilayaCode");
  const deliveryType = watch("deliveryType");
  const paymentMethod = watch("paymentMethod");

  useEffect(() => {
    setValue("items", lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), { shouldValidate: true });
    setValue("idempotencyKey", idempotencyKey);
  }, [lines, setValue, idempotencyKey]);

  useEffect(() => {
    if (lines.length === 0) return;
    const supabase = getSupabaseBrowserClient();
    (async () => {
      const { data } = await supabase.from("product_variants").select("id, size, color_name_fr, products!inner(name_fr, price, sale_price, product_images(path))").in("id", lines.map((l) => l.variantId));
      if (!data) return;
      const rows = data as unknown as VariantRow[];
      const map = new Map(rows.map((r) => [r.id, r]));
      setResolved(
        lines.map((l) => {
          const r = map.get(l.variantId);
          const p = r?.products;
          return {
            variantId: l.variantId, quantity: l.quantity,
            name: p?.name_fr ?? l.variantId.slice(0, 8),
            price: p ? (p.sale_price ?? p.price) : 0,
            image: p?.product_images?.[0]?.path ?? "",
            size: r?.size ?? "", colorName: r?.color_name_fr ?? "",
          };
        })
      );
    })();
  }, [lines]);

  const subtotal = useMemo(() => resolved.reduce((a, r) => a + r.price * r.quantity, 0), [resolved]);
  const shipping = useMemo(() => {
    if (!wilayaCode || !deliveryType) return 0;
    try { return getShippingFee(Number(wilayaCode), deliveryType); } catch { return 0; }
  }, [wilayaCode, deliveryType]);
  const total = subtotal + shipping;

  const filteredWilayas = useMemo(() => {
    if (!wilayaQuery) return wilayas.slice(0, 8);
    const q = wilayaQuery.toLowerCase();
    return wilayas.filter((w) => w.name.toLowerCase().includes(q) || w.arName.includes(wilayaQuery) || String(w.code).includes(q)).slice(0, 8);
  }, [wilayaQuery, wilayas]);

  useEffect(() => {
    if (!placed && lines.length === 0) router.replace("/cart");
  }, [placed, lines.length, router]);

  useEffect(() => {
    if (state.ok && state.publicId && state.token) {
      setPlaced(true);
      clear();
      sessionStorage.setItem("radiastore-confirmation", JSON.stringify({ publicId: state.publicId, token: state.token }));
      router.push(`/order-confirmation?t=${encodeURIComponent(state.token)}`);
    }
  }, [state, clear, router]);

  if (lines.length === 0) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p>
        <h1 className="font-serif text-4xl">{t("title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <form action={formAction} className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <input type="text" {...register("honeypot")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <input type="hidden" {...register("idempotencyKey")} value={idempotencyKey} />
        <input type="hidden" {...register("items" as const)} value={JSON.stringify(lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })))} />

        <div className="space-y-8">
          <section className="rounded-md bg-card p-5 shadow-sm md:p-7">
            <h2 className="mb-6 font-serif text-2xl">{t("customerInfo")}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium">{t("fullName")} *</span>
                <Input {...register("customerName")} placeholder={t("fullNamePlaceholder")} aria-invalid={!!errors.customerName} />
                {errors.customerName && <p className="text-xs text-destructive">{errors.customerName.message}</p>}
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium">{t("phone")} *</span>
                <Input {...register("phone")} placeholder={t("phonePlaceholder")} type="tel" dir="ltr" aria-invalid={!!errors.phone} />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium">{t("wilaya")} *</span>
                <Input placeholder={t("selectWilaya")} value={wilayaQuery} onChange={(e) => setWilayaQuery(e.target.value)} list="wilaya-list" />
                <datalist id="wilaya-list">
                  {filteredWilayas.map((w) => <option key={w.code} value={`${w.code} - ${w.name}`} />)}
                </datalist>
                <select {...register("wilayaCode", { valueAsNumber: true })} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">{t("selectWilaya")}</option>
                  {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} - {w.name} / {w.arName}</option>)}
                </select>
                {errors.wilayaCode && <p className="text-xs text-destructive">{errors.wilayaCode.message}</p>}
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium">{t("commune")} *</span>
                <Input {...register("commune")} placeholder={t("communePlaceholder")} aria-invalid={!!errors.commune} />
                {errors.commune && <p className="text-xs text-destructive">{errors.commune.message}</p>}
              </label>
              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-medium">{t("address")} *</span>
                <textarea {...register("address")} placeholder={t("addressPlaceholder")} className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-3 text-sm" aria-invalid={!!errors.address} />
                {errors.address && <p className="text-xs text-destructive">{errors.address.message}</p>}
              </label>
              <div className="sm:col-span-2">
                <span className="mb-3 block text-sm font-medium">{t("deliveryType")}</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <DeliveryOption active={deliveryType === "home"} onClick={() => setValue("deliveryType", "home")} icon={<Truck className="h-5 w-5" />} label={t("homeDelivery")} />
                  <DeliveryOption active={deliveryType === "desk"} onClick={() => setValue("deliveryType", "desk")} icon={<MapPin className="h-5 w-5" />} label={t("stopDesk")} />
                </div>
                <input type="hidden" {...register("deliveryType")} />
              </div>
              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-medium">{t("note")}</span>
                <textarea {...register("note")} placeholder={t("notePlaceholder")} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-3 text-sm" />
              </label>
              <div className="sm:col-span-2">
                <span className="mb-3 block text-sm font-medium">Paiement *</span>
                <div className="grid gap-2">
                  {(["cod", "manual_baridimob", "chargily"] as const).map((m) => (
                    <label key={m} className={`flex items-center gap-3 rounded-md border p-3 text-sm ${paymentMethod === m ? "border-primary ring-1 ring-primary" : "border-border"}`}>
                      <input type="radio" value={m} checked={paymentMethod === m} onChange={() => setValue("paymentMethod", m)} />
                      <span className="font-medium">{m === "cod" ? "Paiement à la livraison (COD)" : m === "manual_baridimob" ? "BaridiMob / CCP (preuve)" : "Chargily Pay (CIB / Edahabia)"}</span>
                      {paymentMethod === m && <Check className="ms-auto h-4 w-4 text-primary" />}
                    </label>
                  ))}
                </div>
                <input type="hidden" {...register("paymentMethod")} />
                {paymentMethod !== "cod" && <p className="mt-2 text-xs text-muted-foreground">{paymentMethod === "manual_baridimob" ? "Vous recevrez un RIP et QR après validation. Preuve à uploader." : "Redirection Chargily sécurisée après création de commande."}</p>}
              </div>
            </div>
            {state.error && <p className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{state.error}</p>}
            {Object.keys(errors).length > 0 && <p className="mt-2 text-xs text-destructive">{t("fillForm")}</p>}
          </section>

          <section className="rounded-md border border-primary/20 bg-primary/5 p-5 md:p-7">
            <h2 className="flex items-center gap-2 font-serif text-2xl"><BadgeDollarSign className="h-6 w-6 text-primary" />{t("codTitle")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("codDesc")}</p>
          </section>
        </div>

        <aside className="h-fit rounded-md bg-card p-6 shadow-sm lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl">{t("orderSummary")}</h2>
          <div className="mt-5 space-y-3">
            {resolved.map((item) => (
              <div key={item.variantId} className="flex justify-between gap-3 text-sm">
                <span className="line-clamp-1 text-muted-foreground">{item.name} · {item.size} × {item.quantity}</span>
                <span>{formatPrice(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="my-5 border-t border-border" />
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">{t("subtotal")}</span><span>{formatPrice(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">{t("shipping")}</span><span>{shipping ? formatPrice(shipping) : "—"}</span></div>
          </div>
          <div className="my-5 border-t border-border" />
          <div className="flex justify-between text-lg font-semibold"><span>{t("total")}</span><span className="text-primary">{formatPrice(total)}</span></div>
          <p className="mt-2 text-xs text-muted-foreground">Prix vérifié côté serveur. Livraison calculée depuis la DB.</p>
          <Button type="submit" className="mt-6 w-full" size="lg" disabled={pending}>
            {pending ? (t("placingOrder") ?? "Traitement...") : t("placeOrder")}
          </Button>
          {watch("phone") && !isValidAlgerianPhone(watch("phone") ?? "") && <p className="mt-2 text-center text-xs text-destructive">{t("invalidPhone")}</p>}
        </aside>
      </form>
    </div>
  );
}

function DeliveryOption({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-14 items-center gap-3 rounded-md border p-4 text-start transition ${active ? "border-primary bg-background ring-1 ring-primary" : "border-border bg-background/50"}`}>
      {icon}<span className="flex-1 text-sm font-medium">{label}</span>{active && <Check className="h-4 w-4 text-primary" />}
    </button>
  );
}
