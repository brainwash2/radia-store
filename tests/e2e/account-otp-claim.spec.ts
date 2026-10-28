import { test, expect } from '@playwright/test';

const SKIP = !process.env.E2E_AUTH;

test.describe('Account — phone OTP claim', () => {
  test.skip(SKIP, 'Set E2E_AUTH=1 and seed customer@test.local / customer-password to run.');

  test('requesting a code works; completing verification only runs against a non-production server', async ({ page }) => {
    await page.goto('/fr/login');
    await page.locator('input[name="email"]').fill('customer@test.local');
    await page.locator('input[name="password"]').fill('customer-password');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await page.goto('/fr/account');
    await page.locator('input[type="tel"]').fill('0540112233');
    await page.getByRole('button', { name: 'Recevoir le code' }).click();
    await expect(page.getByRole('button', { name: /Vérifier/ })).toBeVisible();

    const devCodeHint = page.locator('span.font-mono');
    const hasDevCode = await devCodeHint.isVisible().catch(() => false);
    test.skip(
      !hasDevCode,
      'OTP dev-code hint not rendered — this server is a production build (NODE_ENV=production), ' +
        'where the code is deliberately never echoed to the UI. To exercise full verification, run ' +
        'Playwright with PLAYWRIGHT_BASE_URL pointing at a `next dev` server instead.',
    );

    const code = await devCodeHint.textContent();
    await page.locator('input[inputmode="numeric"]').fill(code!.trim());
    await page.getByRole('button', { name: /^Vérifier$/ }).click();
    await expect(page.getByText(/Téléphone vérifié/)).toBeVisible();
  });
});
