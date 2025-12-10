import { test, expect } from '@playwright/test';

test.describe('Chat', () => {
  test.use({ storageState: 'auth-state.json' });

  test('user can send message and receive response', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    await page.fill('[data-testid="message-input"]', 'Hello, how are you?');
    await page.screenshot({ path: 'images/chat/01-message-typed.png' });

    await page.click('[data-testid="send-button"]');

    // Wait for user message to appear
    await expect(page.locator('[data-testid="message-user"]')).toBeVisible();
    await page.screenshot({ path: 'images/chat/02-user-message.png' });

    // Wait for assistant response (with streaming)
    await expect(page.locator('[data-testid="message-assistant"]')).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/chat/03-assistant-response.png' });
  });

  test('streaming shows tokens per second', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    await page.fill('[data-testid="message-input"]', 'Tell me a short story');
    await page.click('[data-testid="send-button"]');

    // Check tokens per second indicator appears during streaming
    await expect(page.locator('[data-testid="tokens-per-second"]')).toBeVisible();
    await page.screenshot({ path: 'images/chat/04-streaming.png' });
  });

  test('message history persists', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Send message
    await page.fill('[data-testid="message-input"]', 'Remember this: apple');
    await page.click('[data-testid="send-button"]');
    await expect(page.locator('[data-testid="message-assistant"]')).toBeVisible({ timeout: 30000 });

    // Reload page
    await page.reload();

    // Messages should still be there
    await expect(page.locator('[data-testid="message-user"]')).toContainText('apple');
    await page.screenshot({ path: 'images/chat/05-persisted.png' });
  });
});
