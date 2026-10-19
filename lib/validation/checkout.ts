import { z } from "zod";
import { isValidAlgerianPhone } from "@/lib/format";

export const checkoutItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(10),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().refine(isValidAlgerianPhone, "Numéro algérien invalide (05/06/07 + 8 chiffres)"),
  wilayaCode: z.coerce.number().int().min(1).max(999),
  commune: z.string().trim().min(2).max(120),
  address: z.string().trim().min(10).max(500),
  deliveryType: z.enum(["home", "desk"]),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  paymentMethod: z.enum(["cod", "manual_baridimob", "chargily"]),
  items: z.array(checkoutItemSchema).min(1).max(20),
  honeypot: z.string().max(0).optional().or(z.literal("")), 
  idempotencyKey: z.string().uuid().optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;
