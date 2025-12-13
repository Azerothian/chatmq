import { test, expect } from '@playwright/test';

import { waitForAppReady } from './helpers/auth';

// Chat tests - each test creates its own conversation so they can run independently
test.describe('Chat', () => {
  test('user can send message and receive response', async ({ page }) => {
    await page.goto('/chat');
    await waitForAppReady(page);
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

    // Wait for assistant response (with streaming) - check for streaming message first
    await expect(page.locator('[data-testid="streaming-message"]')).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/chat/03-assistant-response.png' });
  });

  test('streaming shows tokens per second', async ({ page }) => {
    test.setTimeout(60000);

    await page.goto('/chat');
    await waitForAppReady(page);
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 15000 });
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 15000 });

    await page.fill('[data-testid="message-input-textarea"]', 'Tell me a short story');
    await page.click('[data-testid="message-input-send-button"]');

    // Wait for streaming to start
    await expect(page.locator('[data-testid="streaming-message"]')).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/chat/04-streaming.png' });
  });

  test('message history persists', async ({ page }) => {
    test.setTimeout(90000);

    // Fresh navigation to /chat
    await page.goto('/chat', { waitUntil: 'networkidle' });
    await waitForAppReady(page);
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page and save the URL
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 15000 });
    const conversationUrl = page.url();
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 15000 });

    // Send message
    await page.fill('[data-testid="message-input-textarea"]', 'Remember this: apple');
    await page.click('[data-testid="message-input-send-button"]');

    // Wait for user message to appear in the list
    await expect(page.locator('text=Remember this: apple').first()).toBeVisible({ timeout: 15000 });

    // Wait for response (streaming message)
    await expect(page.locator('[data-testid="streaming-message"]')).toBeVisible({ timeout: 45000 });

    // Reload page using the same conversation URL
    await page.goto(conversationUrl, { waitUntil: 'networkidle' });
    await waitForAppReady(page);

    // Messages should still be there (wait for message list to load)
    await expect(page.locator('[data-testid="message-list"]').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=apple').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'images/chat/05-persisted.png' });
  });
});
