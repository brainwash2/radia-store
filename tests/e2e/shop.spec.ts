import { test, expect } from '@playwright/test';

test.describe('Shop browsing', () => {

  test('homepage hero fits the viewport without horizontal overflow', async ({ page }) => {
    await page.goto('/fr');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('product-card quick-add is a separate control from product navigation', async ({ page }) => {
    await page.goto('/fr/shop');
    const productCard = page.getByTestId('product-card').first();
    await expect(productCard).toBeVisible();
    await expect(productCard.getByRole('link').first()).toBeVisible();
    await expect(productCard.getByRole('button').first()).toBeVisible();
    expect(await productCard.locator('a button').count()).toBe(0);
  });
  test('category filter updates URL and results', async ({ page }) => {
    await page.goto('/fr/shop');
    await page.getByLabel('Catégorie').selectOption('women');
    await expect(page).toHaveURL(/[?&]category=women/);
    const firstProduct = page.locator('a[href^="/fr/product/"]').first();
    await expect(firstProduct).toBeVisible();
    // Assert at least one product is visible (meaning the filter worked)
  });

  test('injected q returns 200 and no products', async ({ page }) => {
    await page.goto('/fr/shop?q=zzz%2Cprice.gt.0%2Cslug.ilike.q');
    await expect(page.getByRole('heading', { level: 1, name: 'Boutique' })).toBeVisible();
    await expect(page.getByText('Aucun article trouvé')).toBeVisible();
  });
});

test.describe('Product page — D18 sticky bar + WhatsApp float', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('sticky bar and WhatsApp float do not overlap', async ({ page }) => {
    await page.goto('/fr/product/robe-florale-cream');
    const stickyBar = page.locator('.fixed.inset-x-0.bottom-0').first();
    const float = page.locator('[data-whatsapp-float]');
    await expect(stickyBar).toBeVisible();
    await expect(float).toBeVisible();
    const barBox = await stickyBar.boundingBox();
    const floatBox = await float.boundingBox();
    if (barBox && floatBox) {
      // Float must be ABOVE the sticky bar (its bottom Y must be less than the bar's top Y)
      expect(floatBox.y + floatBox.height).toBeLessThanOrEqual(barBox.y);
    }
  });
});
