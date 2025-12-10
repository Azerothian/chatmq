import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('user can log in via Keycloak', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);

    await page.screenshot({ path: 'images/auth/01-login-page.png' });

    await page.fill('[name="username"]', 'testuser');
    await page.fill('[name="password"]', 'testpassword');
    await page.screenshot({ path: 'images/auth/02-credentials-entered.png' });

    await page.click('button[type="submit"]');
    await page.waitForURL('/chat');

    await page.screenshot({ path: 'images/auth/03-logged-in.png' });
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
  });

  test('user can log out', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="logout-button"]');
    await expect(page).toHaveURL(/\/login/);
  });

  test('protected routes redirect to login', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/chat');
    await expect(page).toHaveURL(/\/login/);
  });
});
