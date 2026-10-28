import { test, expect } from '@playwright/test';
import { seedAwaitingVerificationOrder } from './helpers/seed-order';

const SKIP = !process.env.E2E_AUTH;

test.describe('Admin — BaridiMob payment review', () => {
  test.skip(SKIP, 'Set E2E_AUTH=1 and seed admin@test.local / admin-password to run.');

  test('admin approves a pending proof and the order confirms', async ({ page }) => {
    const fixture = await seedAwaitingVerificationOrder();

    await page.goto('/fr/login');
    await page.locator('input[name="email"]').fill('admin@test.local');
    await page.locator('input[name="password"]').fill('admin-password');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/fr$/);

    await page.goto('/fr/admin/payments');
    const row = page.locator('li', { has: page.getByText(fixture.publicId) });
    await expect(row).toBeVisible();

    await row.getByRole('button', { name: 'Approuver' }).click();
    await expect(page.getByRole('button', { name: /^Approuver \d/ })).toBeVisible();
    await page.getByRole('button', { name: /^Approuver \d/ }).click();

    await expect(page.getByText(new RegExp(`${fixture.publicId}.*confirmée`))).toBeVisible();
    await expect(page.locator('li', { has: page.getByText(fixture.publicId) })).toHaveCount(0);
  });

  test('admin rejects a proof with a reason, order stays open for a re-upload', async ({ page }) => {
    const fixture = await seedAwaitingVerificationOrder();

    await page.goto('/fr/login');
    await page.locator('input[name="email"]').fill('admin@test.local');
    await page.locator('input[name="password"]').fill('admin-password');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await page.goto('/fr/admin/payments');
    const row = page.locator('li', { has: page.getByText(fixture.publicId) });
    await row.getByRole('button', { name: 'Rejeter' }).click();

    await page.getByText('Montant incorrect').click();
    await page.getByRole('button', { name: 'Rejeter le paiement' }).click();

    await expect(page.getByText(/Paiement rejeté/)).toBeVisible();
  });
});
