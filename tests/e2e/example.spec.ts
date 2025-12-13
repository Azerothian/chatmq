import { test, expect } from '@playwright/test';
import { useAuthState } from './helpers/auth';

test.describe('Example E2E Tests', () => {
  test('should load the homepage', async ({ page }) => {
    await page.goto('/');
    expect(page.url()).toContain('localhost:3000');
  });

  test('should navigate to login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/.*login/);
  });

  test.describe('Authenticated tests', () => {
    test.beforeEach(async ({ page }) => {
      // Use saved auth state
      await useAuthState(page);
    });

    test('should access protected route when authenticated', async ({
      page,
    }) => {
      await page.goto('/chat');
      // Verify we're on the chat page
      await expect(page).toHaveURL(/.*chat/);
    });
  });

  test.describe('Unauthenticated tests', () => {
    // Use a fresh context without saved auth state
    test.use({ storageState: { cookies: [], origins: [] } });

    test('should redirect to login when accessing protected route', async ({
      page,
    }) => {
      await page.goto('/chat');
      // Should redirect to login page or OAuth provider (Keycloak)
      await expect(page).toHaveURL(/(.*login|.*keycloak.*)/, { timeout: 10000 });
    });
  });
});
