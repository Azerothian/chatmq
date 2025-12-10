import { Page } from '@playwright/test';
import * as fs from 'fs';

export async function loginAs(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.fill('[name="username"]', username);
  await page.fill('[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('/chat');
}

export async function useAuthState(page: Page) {
  if (fs.existsSync('auth-state.json')) {
    const authState = JSON.parse(fs.readFileSync('auth-state.json', 'utf-8'));
    await page.context().addCookies(authState.cookies);
  } else {
    console.warn('Auth state file not found, skipping auth state setup');
  }
}

export async function logout(page: Page) {
  await page.goto('/logout');
  await page.waitForURL('/login');
}

export async function isAuthenticated(page: Page): Promise<boolean> {
  try {
    const cookies = await page.context().cookies();
    return cookies.some((cookie) => cookie.name.includes('session'));
  } catch {
    return false;
  }
}
