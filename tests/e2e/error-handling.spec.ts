import { test, expect } from '@playwright/test';

test.describe('Error Handling', () => {
  test.use({ storageState: 'auth-state.json' });

  test('network error shows reconnecting status', async ({ page }) => {
    await page.goto('/chat');

    // Simulate network issue by blocking WebSocket
    await page.route('**/socket.io/*', (route) => route.abort());

    await expect(page.locator('[data-testid="connection-status"]')).toContainText('Disconnected');
    await page.screenshot({ path: 'images/errors/01-disconnected.png' });
  });

  test('API error shows user-friendly message', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Mock error response
    await page.route('**/rpc', (route) => {
      route.fulfill({
        status: 500,
        body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Server error' } }),
      });
    });

    await page.fill('[data-testid="message-input"]', 'test');
    await page.click('[data-testid="send-button"]');

    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await page.screenshot({ path: 'images/errors/02-api-error.png' });
  });
});
