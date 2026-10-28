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
