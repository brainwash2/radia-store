import { test, expect } from '@playwright/test';

for (const locale of ['fr', 'ar'] as const) {
  test.describe(`BaridiMob checkout + proof upload — ${locale.toUpperCase()}`, () => {
    test('selecting BaridiMob at checkout surfaces the proof-upload form, and a valid file upload succeeds', async ({ page }) => {
      await page.goto(`/${locale}/product/robe-florale-cream`);
      await page.locator('button:has-text("Ajouter au panier"), button:has-text("أضف إلى السلة")').first().click();

      await page.goto(`/${locale}/checkout`);
      await page.locator('input[name="customerName"]').fill('Sara Test E2E');
      await page.locator('input[name="phone"]').fill('0666987654');
      await page.locator('select[name="wilayaCode"]').selectOption('16');
      await page.locator('input[name="commune"]').fill('Hydra');
      await page.locator('textarea[name="address"]').fill('2 Rue de Test, Alger');
      await page.locator('input[type="radio"][value="manual_baridimob"]').click();

      await page.locator('form button[type="submit"]').click();
      await expect(page).toHaveURL(/\/order-confirmation\?t=/);

      const form = page.locator('[data-proof-upload-form]');
      await expect(form).toBeVisible();

      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      );
      await page.locator('input[name="proofFile"]').setInputFiles({ name: 'recu.png', mimeType: 'image/png', buffer: png });
      await page.getByRole('button', { name: /Envoyer le justificatif|إرسال الإيصال/ }).click();

      await expect(page.locator('[data-proof-upload-done]')).toBeVisible({ timeout: 10_000 });
    });

    test('rejects a disallowed file type client-side before any upload', async ({ page }) => {
      await page.goto(`/${locale}/product/robe-florale-cream`);
      await page.locator('button:has-text("Ajouter au panier"), button:has-text("أضف إلى السلة")').first().click();
      await page.goto(`/${locale}/checkout`);
      await page.locator('input[name="customerName"]').fill('Karim Test E2E');
      await page.locator('input[name="phone"]').fill('0777112233');
      await page.locator('select[name="wilayaCode"]').selectOption('16');
      await page.locator('input[name="commune"]').fill('Alger Centre');
      await page.locator('textarea[name="address"]').fill('3 Rue de Test');
      await page.locator('input[type="radio"][value="manual_baridimob"]').click();
      await page.locator('form button[type="submit"]').click();
      await expect(page).toHaveURL(/\/order-confirmation\?t=/);

      await page.locator('input[name="proofFile"]').setInputFiles({
        name: 'virus.exe',
        mimeType: 'application/x-msdownload',
        buffer: Buffer.from('not a real exe'),
      });
      await expect(page.locator('input[name="proofFile"]')).toHaveValue('');
      await expect(page.locator('[data-proof-upload-done]')).toHaveCount(0);
    });
  });
}
