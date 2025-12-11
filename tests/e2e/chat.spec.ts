import { test, expect } from '@playwright/test';

test.describe('Chat', () => {
  test.use({ storageState: 'auth-state.json' });

  test('user can send message and receive response', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page (URL should have conversation ID)
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });

    // Wait for message input to be available
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 10000 });

    await page.fill('[data-testid="message-input-textarea"]', 'Hello, how are you?');
    await page.screenshot({ path: 'images/chat/01-message-typed.png' });

    await page.click('[data-testid="message-input-send-button"]');

    // Wait for user message to appear (messages have id-based testids)
    await expect(page.locator('[data-testid^="message-"]').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'images/chat/02-user-message.png' });

    // Wait for assistant response (with streaming) - check for second message or streaming
    await expect(
      page.locator('[data-testid^="message-"]').nth(1).or(page.locator('[data-testid="streaming-message"]'))
    ).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/chat/03-assistant-response.png' });
  });

  test('streaming shows tokens per second', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 10000 });

    await page.fill('[data-testid="message-input-textarea"]', 'Tell me a short story');
    await page.click('[data-testid="message-input-send-button"]');

    // Check streaming message or tokens indicator appears during streaming
    await expect(
      page.locator('[data-testid="streaming-message"]').or(page.locator('text=tokens'))
    ).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'images/chat/04-streaming.png' });
  });

  test('message history persists', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 10000 });

    // Send message
    await page.fill('[data-testid="message-input-textarea"]', 'Remember this: apple');
    await page.click('[data-testid="message-input-send-button"]');

    // Wait for response
    await expect(page.locator('[data-testid^="message-"]').nth(1).or(page.locator('[data-testid="streaming-message"]'))).toBeVisible({ timeout: 30000 });

    // Reload page
    await page.reload();

    // Messages should still be there
    await expect(page.locator('[data-testid="message-list"]')).toBeVisible();
    await expect(page.locator('text=apple')).toBeVisible();
    await page.screenshot({ path: 'images/chat/05-persisted.png' });
  });
});
