"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Plus, Minus, ShoppingBag, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { useCartStore } from "@/lib/cart-store";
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

export function CartDrawer() {
  const t = useTranslations("Cart");
  const { isOpen, closeCart, lines, removeLine, updateQuantity } = useCartStore();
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

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeCart()}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0">
        <SheetHeader className="px-5 py-4 border-b border-border">
          <SheetTitle className="flex items-center gap-2 font-serif text-xl">
            <ShoppingBag className="h-5 w-5" />
            {t("title")}
            {lines.length > 0 && <span className="text-sm text-muted-foreground font-sans">({lines.length} {t("items")})</span>}
          </SheetTitle>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
              <ShoppingBag className="h-10 w-10 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">{t("empty")}</p>
              <p className="text-sm text-muted-foreground mt-1">{t("emptyDesc")}</p>
            </div>
            <Button asChild variant="outline" onClick={closeCart}>
              <Link href="/shop">{t("continueShopping")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <ul className="space-y-4">
                {resolved.map((item) => (
                  <li key={item.variantId} className="flex gap-3">
                    <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md bg-secondary">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-medium leading-tight">{item.name}</h4>
                        <button onClick={() => removeLine(item.variantId)} className="text-muted-foreground hover:text-destructive" aria-label={t("removeItem")}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t("size")}: {item.size} · {item.colorName}
                      </p>
                      <div className="mt-auto flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button onClick={() => updateQuantity(item.variantId, item.quantity - 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-border hover:bg-accent">
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[2rem] text-center text-sm font-medium">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.variantId, item.quantity + 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-border hover:bg-accent">
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-primary">{formatPrice(item.price * item.quantity)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t border-border px-5 py-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{t("subtotal")}</span>
                <span className="font-semibold">{formatPrice(subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">{t("freeShippingNote")}</p>
              <Button asChild className="w-full" size="lg" onClick={closeCart}>
                <Link href="/checkout">{t("checkout")}</Link>
              </Button>
              <Button asChild variant="outline" className="w-full" onClick={closeCart}>
                <Link href="/cart">{t("title")}</Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
