import { test, expect } from '@playwright/test';

for (const locale of ['fr', 'ar'] as const) {
  test(`${locale.toUpperCase()}: a guest can revisit their saved confirmation link and still see order status`, async ({ page, context }) => {
    await page.goto(`/${locale}/product/robe-florale-cream`);
    await page.locator('button:has-text("Ajouter au panier"), button:has-text("أضف إلى السلة")').first().click();
    await page.goto(`/${locale}/checkout`);
    await page.locator('input[name="customerName"]').fill('Yasmine Test E2E');
    await page.locator('input[name="phone"]').fill('0550998877');
    await page.locator('select[name="wilayaCode"]').selectOption('31');
    await page.locator('input[name="commune"]').fill('Bir El Djir');
    await page.locator('textarea[name="address"]').fill('4 Rue de Test');
      await page.getByTestId("payment-cod").click();
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/order-confirmation\?t=/);
    const confirmationUrl = page.url();

    const freshPage = await context.browser()!.newContext().then((c) => c.newPage());
    await freshPage.goto(confirmationUrl);
    await expect(freshPage.locator('strong')).toContainText(/^RS-/);
    await freshPage.close();
  });
}
