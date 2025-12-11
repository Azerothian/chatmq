import { test, expect } from '@playwright/test';

test.describe('Conversations', () => {
  test.use({ storageState: 'auth-state.json' });

  test('user can create new conversation', async ({ page }) => {
    await page.goto('/chat');
    await page.screenshot({ path: 'images/conversations/01-chat-page.png' });

    await page.click('[data-testid="new-conversation"]');

    // Wait for conversation to be created and navigate
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });
    await page.screenshot({ path: 'images/conversations/02-new-conversation.png' });

    // Conversation items have dynamic IDs - at least one should exist
    await expect(page.locator('[data-testid^="conversation-item-"]').first()).toBeVisible({ timeout: 10000 });
  });

  test('user can rename conversation', async ({ page }) => {
    await page.goto('/chat');

    // Create conversation first
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });

    // Wait for conversation item to appear
    const conversationItem = page.locator('[data-testid^="conversation-item-"]').first();
    await expect(conversationItem).toBeVisible({ timeout: 10000 });

    // Hover to show actions and click edit
    await conversationItem.hover();
    await page.click('[data-testid^="conversation-edit-"]');

    // Fill the title input
    await page.fill('[data-testid="conversation-title-input"]', 'My Test Conversation');
    await page.press('[data-testid="conversation-title-input"]', 'Enter');

    await page.screenshot({ path: 'images/conversations/03-renamed.png' });
    await expect(page.locator('[data-testid^="conversation-title-"]')).toContainText('My Test Conversation');
  });

  test('user can archive conversation', async ({ page }) => {
    await page.goto('/chat');

    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });

    // Wait for conversation item to appear
    const conversationItem = page.locator('[data-testid^="conversation-item-"]').first();
    await expect(conversationItem).toBeVisible({ timeout: 10000 });

    // Handle confirm dialog
    page.on('dialog', dialog => dialog.accept());

    // Hover to show actions and click archive
    await conversationItem.hover();
    await page.click('[data-testid^="conversation-archive-"]');

    await page.screenshot({ path: 'images/conversations/04-archived.png' });
    await expect(page.locator('[data-testid^="conversation-item-"]')).toHaveCount(0);
  });
});
