import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_PAGES = ['', '/shop', '/product/robe-florale-cream', '/cart', '/checkout', '/login', '/register'];
const SKIP_AUTH = !process.env.E2E_AUTH;

for (const locale of ['fr', 'ar'] as const) {
  test.describe(`Accessibility (axe-core) — ${locale.toUpperCase()}`, () => {
    for (const path of PUBLIC_PAGES) {
      test(`no serious/critical violations on ${path || '/'}`, async ({ page }) => {
        await page.goto(`/${locale}${path}`);
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        
        // Inline filter: TypeScript correctly infers the full Result[] type here.
        const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        
        if (blocking.length > 0) {
          console.log(JSON.stringify(blocking.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.length })), null, 2));
        }
        expect(blocking).toEqual([]);
      });
    }

    test.describe('Admin & account (authenticated)', () => {
      test.skip(SKIP_AUTH, 'Set E2E_AUTH=1 and seed admin@test.local / admin-password to run.');

      test('admin dashboard has no serious/critical violations', async ({ page }) => {
        await page.goto('/fr/login');
        await page.locator('input[name="email"]').fill('admin@test.local');
        await page.locator('input[name="password"]').fill('admin-password');
        await page.getByRole('button', { name: 'Se connecter' }).click();
        await page.goto(`/${locale}/admin`);
        
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(blocking).toEqual([]);
      });
    });
  });
}

for (const locale of ['fr', 'ar'] as const) {
  test.describe(`Accessibility — checkout with items — ${locale.toUpperCase()}`, () => {
    for (const method of ['chargily', 'whatsapp', 'cod'] as const) {
      test(`no serious/critical violations with ${method} selected`, async ({ page }) => {
        await page.goto(`/${locale}/product/robe-florale-cream`); await page.locator('button:has-text("Ajouter au panier"), button:has-text("أضف إلى السلة")').first().click(); await page.goto(`/${locale}/checkout`); await expect(page.getByTestId('payment-chargily')).toBeVisible(); await page.getByTestId(`payment-${method}`).click();
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        if (blocking.length > 0) { console.log(JSON.stringify(blocking.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.length })), null, 2)); }
        expect(blocking).toEqual([]);
      });
    }
    test('the payment options are a labelled radio group reachable by keyboard', async ({ page }) => {
      await page.goto(`/${locale}/product/robe-florale-cream`); await page.locator('button:has-text("Ajouter au panier"), button:has-text("أضف إلى السلة")').first().click(); await page.goto(`/${locale}/checkout`);
      await expect(page.getByRole('group', { name: /Paiement|طريقة الدفع/ })).toBeVisible(); await expect(page.getByRole('radio')).toHaveCount(3);
      await page.getByRole('radio').first().focus(); await page.keyboard.press('ArrowDown'); await expect(page.getByRole('radio').nth(1)).toBeChecked();
    });
  });
}
