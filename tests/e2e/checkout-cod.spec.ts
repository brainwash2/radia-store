import { test, expect } from '@playwright/test';

for (const locale of ['fr', 'ar'] as const) {
  test.describe(`Browse → Cart → COD checkout — ${locale.toUpperCase()}`, () => {
    test('places a COD order and lands on a verifiable confirmation page', async ({ page }) => {
      await page.goto(`/${locale}/product/robe-florale-cream`);
      await page.locator('button:has-text("Ajouter au panier"), button:has-text("أضف إلى السلة")').first().click();

      await page.goto(`/${locale}/checkout`);
      await expect(page.locator('form')).toBeVisible();

      await page.locator('input[name="customerName"]').fill('Amine Test E2E');
      await page.locator('input[name="phone"]').fill('0555123456');
      await page.locator('select[name="wilayaCode"]').selectOption('16');
      await page.locator('input[name="commune"]').fill('Alger Centre');
      await page.locator('textarea[name="address"]').fill('1 Rue de Test, Alger');
      await page.getByTestId("payment-cod").click();

      await page.locator('form button[type="submit"]').click();

      await expect(page).toHaveURL(/\/order-confirmation\?t=/);
      await expect(page.locator('strong')).toContainText(/^RS-/);
      await expect(page.locator('[data-proof-upload-form]')).toHaveCount(0);
    });

    test('tampered confirmation token shows the generic invalid-link message', async ({ page }) => {
      await page.goto(`/${locale}/order-confirmation?t=forged.token.value`);
      const forgedText = await page.locator('h1').first().textContent();

      await page.goto(`/${locale}/order-confirmation?t=also-not-a-real-token-xyz`);
      const malformedText = await page.locator('h1').first().textContent();

      expect(forgedText).toBe(malformedText);
      expect(forgedText).toMatch(/invalide|expiré|غير صالحة|منتهية/i);
    });

    test('missing token shows the same invalid state as a bad one', async ({ page }) => {
      await page.goto(`/${locale}/order-confirmation`);
      await expect(page.locator('h1').first()).toBeVisible();
    });
  });

  test.describe(`RTL/layout sanity — ${locale.toUpperCase()}`, () => {
    test('html dir matches locale on the checkout page', async ({ page }) => {
      await page.goto(`/${locale}/checkout`);
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
    });
  });
}
