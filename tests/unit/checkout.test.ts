import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("server-only", () => ({}));

const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: () => ({ rpc: mockRpc, from: mockFrom }),
  createSupabaseServerClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: null }, error: null })
    }
  })
}));

vi.mock("@/lib/auth/rate-limit", () => ({
  checkAndConsumeRateLimit: vi.fn().mockResolvedValue({ ok: true, remaining: 5 }),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "1.2.3.4" }),
}));

// Step 9: createOrderAction now calls revalidateTag('products') on success.
// Outside a real Next request context, the real module throws — mock it.
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

import { createOrderAction } from "@/lib/actions/checkout";
import { checkAndConsumeRateLimit } from "@/lib/auth/rate-limit";

const VALID_VARIANT = "11111111-1111-4111-8111-111111111111";
const IDEMPOTENCY = "22222222-2222-4222-8222-222222222222";

function form(data: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(data)) fd.append(k, v);
  return fd;
}

function validForm(overrides: Record<string, string> = {}): FormData {
  return form({
    customerName: "Amina Benali",
    phone: "0555123456",
    wilayaCode: "16",
    commune: "Alger Centre",
    address: "12 Rue Didouche Mourad, Alger Centre, Alger",
    deliveryType: "home",
    note: "",
    paymentMethod: "cod",
    items: JSON.stringify([{ variantId: VALID_VARIANT, quantity: 2 }]),
    honeypot: "",
    idempotencyKey: IDEMPOTENCY,
    ...overrides,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRpc.mockReset();
  vi.stubEnv("AUTOMATION_WEBHOOK_SECRET", "test-secret-0123456789abcdef");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createOrderAction", () => {
  it("ignores client price - server re-prices from DB (price tampering protection)", async () => {
    mockRpc.mockResolvedValue({
      data: { public_id: "RS-20241019-ABCD1234", total: 7800, duplicate: false },
      error: null,
    });

    const fd = validForm();
    const result = await createOrderAction({ ok: false }, fd);

    expect(result.ok).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith("create_order_atomic", expect.objectContaining({
      p_items: [{ variant_id: VALID_VARIANT, quantity: 2 }],
    }));
    const callArg = mockRpc.mock.calls[0][1] as { p_items: unknown };
    expect(JSON.stringify(callArg.p_items)).not.toContain("price");
  });

  it("rejects negative / huge quantities (Zod A04)", async () => {
    const negative = validForm({ items: JSON.stringify([{ variantId: VALID_VARIANT, quantity: -1 }]) });
    expect((await createOrderAction({ ok: false }, negative)).ok).toBe(false);

    const huge = validForm({ items: JSON.stringify([{ variantId: VALID_VARIANT, quantity: 999 }]) });
    expect((await createOrderAction({ ok: false }, huge)).ok).toBe(false);

    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects zero quantity and empty items", async () => {
    const zero = validForm({ items: JSON.stringify([{ variantId: VALID_VARIANT, quantity: 0 }]) });
    expect((await createOrderAction({ ok: false }, zero)).ok).toBe(false);

    const empty = validForm({ items: JSON.stringify([]) });
    expect((await createOrderAction({ ok: false }, empty)).ok).toBe(false);
  });

  it("maps insufficient_stock from RPC to user error (last-unit race)", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "insufficient_stock" } });
    const result = await createOrderAction({ ok: false }, validForm());
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Stock insuffisant/);
  });

  it("rejects honeypot hits (bot protection)", async () => {
    const honey = validForm({ honeypot: "http://spam.com" });
    const result = await createOrderAction({ ok: false }, honey);
    expect(result.ok).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("returns duplicate success without re-creating (idempotency)", async () => {
    mockRpc.mockResolvedValue({
      data: { public_id: "RS-20241019-DUPE0001", total: 7800, duplicate: true },
      error: null,
    });
    const fd1 = validForm();
    const fd2 = validForm();
    const r1 = await createOrderAction({ ok: false }, fd1);
    const r2 = await createOrderAction({ ok: false }, fd2);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r2.publicId).toBe("RS-20241019-DUPE0001");
  });

  it("validates Algerian phone strictly (05/06/07 + 8 digits)", async () => {
    const badPhone = validForm({ phone: "0212345678" });
    expect((await createOrderAction({ ok: false }, badPhone)).ok).toBe(false);

    const shortPhone = validForm({ phone: "05551234" });
    expect((await createOrderAction({ ok: false }, shortPhone)).ok).toBe(false);

    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rate-limits by IP and phone", async () => {
    vi.mocked(checkAndConsumeRateLimit).mockResolvedValueOnce({ ok: false, retryAfterSeconds: 900 });
    const result = await createOrderAction({ ok: false }, validForm());
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Trop de tentatives/);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("fails closed when the signing secret is missing: no order is created, no stock is taken", async () => {
    vi.stubEnv("AUTOMATION_WEBHOOK_SECRET", "");
    const result = await createOrderAction({ ok: false }, validForm());
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/indisponible/);
    expect(mockRpc).not.toHaveBeenCalled();

    vi.stubEnv("AUTOMATION_WEBHOOK_SECRET", "change-me");
    expect((await createOrderAction({ ok: false }, validForm())).ok).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("issues a verifiable confirmation token", async () => {
    mockRpc.mockResolvedValue({
      data: { public_id: "RS-20241019-TOKEN001", total: 7800, duplicate: false },
      error: null,
    });
    const result = await createOrderAction({ ok: false }, validForm());
    expect(result.ok).toBe(true);
    const { verifyConfirmationToken } = await import("@/lib/orders/confirmation-token");
    expect(verifyConfirmationToken(result.token ?? "")).toEqual({ publicId: "RS-20241019-TOKEN001", phone: "0555123456" });
  });

  it("rejects invalid paymentMethod", async () => {
    const bad = validForm({ paymentMethod: "paypal" });
    expect((await createOrderAction({ ok: false }, bad)).ok).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("propagates unknown_wilaya / inactive_wilaya as validation error", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "unknown_wilaya" } });
    const result = await createOrderAction({ ok: false }, validForm({ wilayaCode: "99" }));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Wilaya invalide/);
  });
});
