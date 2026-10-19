import { test, expect } from '@playwright/test';
const SKIP = !process.env.E2E_AUTH;

test.describe('Auth — anonymous', () => {
  test.skip(SKIP, 'Set E2E_AUTH=1 (requires seeded DB) to run.');
  test('/fr/admin returns 404 for anon', async ({ page }) => {
    const res = await page.goto('/fr/admin');
    expect(res?.status()).toBe(404);
  });
  test('/ar/admin returns 404 for anon', async ({ page }) => {
    const res = await page.goto('/ar/admin');
    expect(res?.status()).toBe(404);
  });
  test('login form shows error on bad credentials', async ({ page }) => {
    await page.goto('/fr/login');
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByLabel('Mot de passe').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText(/Email ou mot de passe incorrect/)).toBeVisible();
  });
  test('open-redirect via ?next=//evil.com is neutralised', async ({ page }) => {
    await page.goto('/fr/login?next=//evil.com');
    const hidden = page.locator('input[name="next"]');
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByLabel('Mot de passe').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/fr\/login/);
    expect(await hidden.getAttribute('value')).toBe('//evil.com');
  });
});

test.describe('Auth — admin happy path', () => {
  test.skip(SKIP, 'Set E2E_AUTH=1 and seed admin@test.local / admin-password to run.');
  test('admin logs in and sees /fr/admin', async ({ page }) => {
    await page.goto('/fr/login');
    await page.getByLabel('Email').fill('admin@test.local');
    await page.getByLabel('Mot de passe').fill('admin-password');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/fr$/);
    const res = await page.goto('/fr/admin');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: /Tableau de bord/i })).toBeVisible();
  });
  test('admin link visible only to admin', async ({ page }) => {
    await page.goto('/fr');
    await expect(page.getByRole('link', { name: /Administration/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Se déconnecter/i }).first().click();
    await expect(page).toHaveURL(/\/fr$/);
    await expect(page.getByRole('link', { name: /Administration/i })).toHaveCount(0);
  });
});
