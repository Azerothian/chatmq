import { Page } from '@playwright/test';
import * as fs from 'fs';

/**
 * Login via login page -> Keycloak OAuth flow
 * The login page auto-redirects to Keycloak
 */
export async function loginAs(page: Page, username: string, password: string) {
  // 1. Go to login page (auto-redirects to Keycloak)
  await page.goto('/login');

  // 2. Wait for redirect to Keycloak login page
  await page.waitForURL(/\/realms\/.*\/protocol\/openid-connect\/auth/, { timeout: 20000 });

  // 3. Fill Keycloak login form
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('#kc-login');

  // 4. Wait for redirect back to app
  await page.waitForURL(/localhost:3000/, { timeout: 15000 });
}

export async function useAuthState(page: Page) {
  if (fs.existsSync('auth-state.json')) {
    const authState = JSON.parse(fs.readFileSync('auth-state.json', 'utf-8'));
    await page.context().addCookies(authState.cookies);
  } else {
    console.warn('Auth state file not found, skipping auth state setup');
  }
}

/**
 * Logout via NextAuth signout endpoint
 */
export async function logout(page: Page) {
  // NextAuth signout endpoint
  await page.goto('/api/auth/signout');

  // Click the sign out button if present
  const signOutButton = page.locator('button:has-text("Sign out")');
  if (await signOutButton.isVisible({ timeout: 2000 }).catch(() => false)) {
    await signOutButton.click();
  }

  // Wait for redirect to home or login
  await page.waitForURL(/localhost:3000/, { timeout: 10000 });
}

export async function isAuthenticated(page: Page): Promise<boolean> {
  try {
    const cookies = await page.context().cookies();
    // NextAuth uses 'next-auth.session-token' for session cookies
    return cookies.some(
      (cookie) =>
        cookie.name === 'next-auth.session-token' ||
        cookie.name === '__Secure-next-auth.session-token'
    );
  } catch {
    return false;
  }
}
