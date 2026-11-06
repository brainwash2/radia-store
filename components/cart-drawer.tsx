"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@/i18n/routing";
import { Plus, Minus, ShoppingBag, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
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

type VariantInfo = {
  name: string;
  price: number;
  image: string;
  size: string;
  colorName: string;
};

async function fetchVariantInfo(variantIds: string[]): Promise<Map<string, VariantInfo>> {
  if (variantIds.length === 0) return new Map();
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase
    .from("product_variants")
    .select("id, size, color_name_fr, products!inner(name_fr, price, sale_price, product_images(path))")
    .in("id", variantIds);
  const rows = (data ?? []) as unknown as VariantRow[];
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const map = new Map<string, VariantInfo>();
  for (const r of rows) {
    const path = r.products.product_images?.[0]?.path;
    const image = path ? (path.startsWith("http") ? path : `${baseUrl}/storage/v1/object/public/product-images/${path}`) : "/placeholder.png";
    map.set(r.id, {
      name: r.products.name_fr,
      price: r.products.sale_price ?? r.products.price,
      image,
      size: r.size,
      colorName: r.color_name_fr,
    });
  }
  return map;
}

export function CartDrawer() {
  const t = useTranslations("Cart");
  const { isOpen, closeCart, lines, removeLine, updateQuantity } = useCartStore();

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
      variantId: l.variantId,
      quantity: l.quantity,
      name: info?.name ?? l.variantId.slice(0, 8),
      price: info?.price ?? 0,
      image: info?.image ?? "/placeholder.png",
      size: info?.size ?? "",
      colorName: info?.colorName ?? "",
    };
  });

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
                <AnimatePresence initial={false}>
                  {resolved.map((item) => (
                    <motion.li 
                      key={item.variantId} 
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                      className="flex gap-3"
                    >
                      <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md bg-secondary">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="flex flex-1 flex-col gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-medium leading-tight">{item.name}</h4>
                          <button onClick={() => removeLine(item.variantId)} className="text-muted-foreground hover:text-destructive transition-colors" aria-label={t("removeItem")}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {t("size")}: {item.size} · {item.colorName}
                        </p>
                        <div className="mt-auto flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            <button onClick={() => updateQuantity(item.variantId, item.quantity - 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-border hover:bg-accent transition-colors">
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[2rem] text-center text-sm font-medium">{item.quantity}</span>
                            <button onClick={() => updateQuantity(item.variantId, item.quantity + 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-border hover:bg-accent transition-colors">
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-primary">{formatPrice(item.price * item.quantity)}</span>
                        </div>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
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
