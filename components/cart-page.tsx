"use client";

import { useMemo } from "react";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { useCartStore } from "@/lib/cart-store";
import { formatPrice } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { motion, AnimatePresence } from "framer-motion";

type VariantRow = {
  id: string;
  size: string;
  color_name_fr: string;
  products: {
    name_fr: string;
    price: number;
    sale_price: number | null;
    product_images: { path: string }[];
  };
};

type VariantInfo = { name: string; price: number; image: string; size: string; colorName: string };

async function fetchVariantInfo(variantIds: string[]): Promise<Map<string, VariantInfo>> {
  if (variantIds.length === 0) return new Map();
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase.from("product_variants").select("id, size, color_name_fr, products!inner(name_fr, price, sale_price, product_images(path))").in("id", variantIds);
  const rows = (data ?? []) as unknown as VariantRow[];
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const map = new Map<string, VariantInfo>();
  for (const r of rows) {
    const path = r.products.product_images?.[0]?.path;
    const image = path ? (path.startsWith("http") ? path : `${baseUrl}/storage/v1/object/public/product-images/${path}`) : "/placeholder.png";
    map.set(r.id, { name: r.products.name_fr, price: r.products.sale_price ?? r.products.price, image, size: r.size, colorName: r.color_name_fr });
  }
  return map;
}

export function CartPage() {
  const t = useTranslations("Cart");
  const { lines, updateQuantity, removeLine, clear } = useCartStore();
  const variantIds = useMemo(() => [...new Set(lines.map((l) => l.variantId))].sort(), [lines]);

  const { data: infoByVariant } = useQuery({
    queryKey: ["cart-variants", variantIds],
    queryFn: () => fetchVariantInfo(variantIds),
    enabled: variantIds.length > 0,
    staleTime: 5 * 60_000,
  });

  const resolved = lines.map((l) => {
    const info = infoByVariant?.get(l.variantId);
    return {
      variantId: l.variantId, quantity: l.quantity,
      name: info?.name ?? l.variantId.slice(0, 8), price: info?.price ?? 0,
      image: info?.image ?? "/placeholder.png", size: info?.size ?? "", colorName: info?.colorName ?? "",
    };
  });

  const subtotal = resolved.reduce((a, r) => a + r.price * r.quantity, 0);

  if (!lines.length)
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-secondary mb-6">
          <ShoppingBag className="h-12 w-12 text-muted-foreground" />
        </div>
        <h1 className="font-serif text-3xl">{t("empty")}</h1>
        <p className="mt-2 text-muted-foreground">{t("emptyDesc")}</p>
        <Button asChild className="mt-7" size="lg">
          <Link href="/shop">{t("continueShopping")}</Link>
        </Button>
      </div>
    );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p>
          <h1 className="font-serif text-4xl">{t("title")}</h1>
        </div>
        <button type="button" onClick={clear} className="text-sm text-muted-foreground underline-offset-4 hover:text-destructive hover:underline transition-colors">{t("clearCart")}</button>
      </div>
      
      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {resolved.map((item) => (
              <motion.div 
                key={item.variantId} 
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex gap-4 border border-border bg-card p-4 rounded-lg shadow-sm"
              >
                <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-md bg-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex justify-between gap-3">
                    <div>
                      <h2 className="font-medium">{item.name}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{t("size")}: {item.size} · {item.colorName}</p>
                    </div>
                    <button type="button" onClick={() => removeLine(item.variantId)} aria-label={t("removeItem")} className="text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center gap-2">
                      <button type="button" className="flex h-8 w-8 items-center justify-center rounded-md border hover:bg-secondary transition-colors" onClick={() => updateQuantity(item.variantId, item.quantity - 1)}>
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                      <button type="button" className="flex h-8 w-8 items-center justify-center rounded-md border hover:bg-secondary transition-colors" onClick={() => updateQuantity(item.variantId, item.quantity + 1)}>
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <strong className="text-lg">{formatPrice(item.price * item.quantity)}</strong>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        
        <aside className="h-fit rounded-lg border border-border bg-card p-6 shadow-md sticky top-24">
          <h2 className="font-serif text-2xl mb-6">{t("total")}</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("subtotal")}</span>
              <span className="font-medium">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("shipping")}</span>
              <span className="text-xs text-muted-foreground">{t("freeShippingNote")}</span>
            </div>
          </div>
          <div className="my-6 border-t border-border" />
          <div className="flex justify-between font-semibold text-lg mb-6">
            <span>{t("total")}</span>
            <span className="text-primary">{formatPrice(subtotal)}</span>
          </div>
          <Button asChild className="w-full" size="lg">
            <Link href="/checkout" className="flex items-center gap-2">
              {t("checkout")} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}
