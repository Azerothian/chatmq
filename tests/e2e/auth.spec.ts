import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('user can log in via Keycloak', async ({ page }) => {
    // Clear any existing auth state to test fresh login
    await page.context().clearCookies();

    // 1. Go to login page - it auto-redirects to Keycloak
    await page.goto('/login');
    await page.screenshot({ path: 'images/auth/01-login-page.png' });

    // 2. Wait for Keycloak login page (auto-redirect from login page)
    await page.waitForURL(/\/realms\/.*\/protocol\/openid-connect\/auth/, { timeout: 20000 });
    await page.screenshot({ path: 'images/auth/02-keycloak-login.png' });

    // 3. Fill Keycloak credentials
    await page.fill('#username', 'testuser');
    await page.fill('#password', 'testpassword');
    await page.screenshot({ path: 'images/auth/03-credentials-entered.png' });

    // 4. Submit login
    await page.click('#kc-login');

    // 5. Wait for redirect back to app
    await page.waitForURL(/localhost:3000\/chat/, { timeout: 15000 });
    await page.screenshot({ path: 'images/auth/04-logged-in.png' });

    // 6. Verify user is logged in
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible({ timeout: 10000 });
  });

  test('user can log out', async ({ page }) => {
    // Use auth state from global setup
    await page.goto('/chat');

    // Wait for page to load with auth
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible({ timeout: 10000 });

    // Click user menu to open dropdown
    await page.click('[data-testid="user-menu"]');

    // Wait for dropdown to open and click logout
    await expect(page.locator('[data-testid="logout-button"]')).toBeVisible({ timeout: 5000 });
    await page.click('[data-testid="logout-button"]');

    // Should redirect to login page or Keycloak
    await expect(page).toHaveURL(/\/login|\/realms\//, { timeout: 10000 });
  });

  test('protected routes redirect to login', async ({ page }) => {
    // Clear auth state
    await page.context().clearCookies();

    // Try to access protected route
    await page.goto('/chat');

    // Should redirect to login page (which then redirects to Keycloak)
    await expect(page).toHaveURL(/\/login|\/realms\//, { timeout: 10000 });
  });
});
