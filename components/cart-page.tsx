"use client";

import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCartStore } from "@/lib/cart-store";
import { formatPrice } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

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

type Resolved = {
  variantId: string;
  quantity: number;
  name: string;
  price: number;
  image: string;
  size: string;
  colorName: string;
};

export function CartPage() {
  const t = useTranslations("Cart");
  const { lines, updateQuantity, removeLine, clear } = useCartStore();
  const [resolved, setResolved] = useState<Resolved[]>([]);

  useEffect(() => {
    if (lines.length === 0) {
      setResolved([]);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    (async () => {
      const { data } = await supabase
        .from("product_variants")
        .select("id, size, color_name_fr, products!inner(name_fr, price, sale_price, product_images(path))")
        .in(
          "id",
          lines.map((l) => l.variantId)
        );
      if (!data) return;
      const rows = data as unknown as VariantRow[];
      const map = new Map(rows.map((r) => [r.id, r]));
      setResolved(
        lines.map((l) => {
          const r = map.get(l.variantId);
          const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
          const path = r?.products.product_images?.[0]?.path;
          const imageUrl = path ? (path.startsWith("http") ? path : `${baseUrl}/storage/v1/object/public/product-images/${path}`) : "/placeholder.png";
          return {
            variantId: l.variantId,
            quantity: l.quantity,
            name: r?.products.name_fr ?? l.variantId.slice(0, 8),
            price: r ? (r.products.sale_price ?? r.products.price) : 0,
            image: imageUrl,
            size: r?.size ?? "",
            colorName: r?.color_name_fr ?? "",
          };
        })
      );
    })();
  }, [lines]);

  const subtotal = resolved.reduce((a, r) => a + r.price * r.quantity, 0);

  if (!lines.length)
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <ShoppingBag className="h-14 w-14 text-muted-foreground" />
        <h1 className="mt-5 font-serif text-3xl">{t("empty")}</h1>
        <p className="mt-2 text-muted-foreground">{t("emptyDesc")}</p>
        <Button asChild className="mt-7">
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
        <button type="button" onClick={clear} className="text-sm text-muted-foreground underline hover:text-destructive">{t("clearCart")}</button>
      </div>
      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {resolved.map((item) => (
            <div key={item.variantId} className="flex gap-4 border-b border-border pb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={item.name} className="h-32 w-24 object-cover" />
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <div>
                    <h2 className="font-medium">{item.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{t("size")}: {item.size} · {item.colorName}</p>
                  </div>
                  <button type="button" onClick={() => removeLine(item.variantId)} aria-label={t("removeItem")}>
                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
                <div className="mt-auto flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button type="button" className="flex h-8 w-8 items-center justify-center rounded border" onClick={() => updateQuantity(item.variantId, item.quantity - 1)}>
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center text-sm">{item.quantity}</span>
                    <button type="button" className="flex h-8 w-8 items-center justify-center rounded border" onClick={() => updateQuantity(item.variantId, item.quantity + 1)}>
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <strong>{formatPrice(item.price * item.quantity)}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
        <aside className="h-fit rounded-md bg-card p-6 shadow-sm">
          <h2 className="font-serif text-2xl">{t("total")}</h2>
          <div className="mt-5 flex justify-between text-sm">
            <span className="text-muted-foreground">{t("subtotal")}</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="mt-3 flex justify-between text-sm">
            <span className="text-muted-foreground">{t("shipping")}</span>
            <span className="text-xs text-muted-foreground">{t("freeShippingNote")}</span>
          </div>
          <div className="my-5 border-t border-border" />
          <div className="flex justify-between font-semibold">
            <span>{t("total")}</span>
            <span className="text-primary">{formatPrice(subtotal)}</span>
          </div>
          <Button asChild className="mt-6 w-full" size="lg">
            <Link href="/checkout">{t("checkout")}</Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}
