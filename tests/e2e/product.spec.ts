import { test, expect } from '@playwright/test';

/**
 * Product page E2E in FR and AR.
 * Requires a seeded Supabase database containing at least one product.
 */

const PRODUCT_PATH_FR = process.env.E2E_PRODUCT_PATH ?? '/fr/product/robe-florale-cream';
const PRODUCT_PATH_AR = process.env.E2E_PRODUCT_PATH ?? '/ar/product/robe-florale-cream';

test.describe('Product page — FR', () => {
  test('renders title, price, add-to-cart, JSON-LD', async ({ page }) => {
    await page.goto(PRODUCT_PATH_FR);
    // H1 with product name.
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    // Price is formatted with "DA".
    await expect(page.getByText(/DA/).first()).toBeVisible();
    // Add-to-cart button exists.
    await expect(page.getByRole('button', { name: /Ajouter au panier/i }).first()).toBeVisible();

    // JSON-LD: <script type="application/ld+json"> contains Product schema.
    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(jsonLd).toContain('"@type":"Product"');
    expect(jsonLd).toContain('"priceCurrency":"DZD"');
  });

  test('breadcrumb links back to shop', async ({ page }) => {
    await page.goto(PRODUCT_PATH_FR);
    await page.getByRole('link', { name: 'Catégorie' }).click();
    await expect(page).toHaveURL(/\/fr\/shop$/);
  });
});

test.describe('Product page — AR (RTL)', () => {
  test('html dir is rtl and body has font-cairo', async ({ page }) => {
    await page.goto(PRODUCT_PATH_AR);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('dir', 'rtl');
    await expect(html).toHaveAttribute('lang', 'ar');
    await expect(page.locator('body')).toHaveClass(/font-cairo/);
  });

  test('product name renders in Arabic', async ({ page }) => {
    await page.goto(PRODUCT_PATH_AR);
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    const text = await h1.textContent();
    // Arabic characters: \u0600-\u06FF
    expect(text).toMatch(/[\u0600-\u06FF]/);
  });

  test('JSON-LD present in AR too', async ({ page }) => {
    await page.goto(PRODUCT_PATH_AR);
    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(jsonLd).toContain('"@type":"Product"');
  });
});

test.describe('Product page — D18 sticky bar + WhatsApp float', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('sticky add-to-cart bar sets data-sticky-bar on body and lifts WhatsApp float', async ({
    page,
  }) => {
    await page.goto(PRODUCT_PATH_FR);
    // The ProductDetail client component sets this in a useEffect.
    await expect(page.locator('body')).toHaveAttribute('data-sticky-bar', 'true');
    // WhatsApp float is offset (not at bottom-5). We assert it exists and is visible.
    const float = page.locator('[data-whatsapp-float]');
    await expect(float).toBeVisible();
  });
});