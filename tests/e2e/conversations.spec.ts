import { test, expect } from '@playwright/test';

import { waitForAppReady } from './helpers/auth';

// Run these tests serially to avoid database conflicts
test.describe.serial('Conversations', () => {
  test('user can create new conversation', async ({ page }) => {
    await page.goto('/chat');
    await waitForAppReady(page);
    await page.screenshot({ path: 'images/conversations/01-chat-page.png' });

    // Wait for the New Chat button to be visible and clickable
    await expect(page.locator('[data-testid="new-conversation"]')).toBeVisible({ timeout: 10000 });
    await page.click('[data-testid="new-conversation"]');

    // Wait for conversation to be created and navigate (increased timeout for RPC latency)
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 30000 });
    await page.screenshot({ path: 'images/conversations/02-new-conversation.png' });

    // Conversation items have dynamic IDs - at least one should exist
    await expect(page.locator('[data-testid^="conversation-item-"]').first()).toBeVisible({ timeout: 10000 });
  });

  test('user can rename conversation', async ({ page }) => {
    test.setTimeout(60000);

    await page.goto('/chat');
    await waitForAppReady(page);

    // Create conversation first
    await expect(page.locator('[data-testid="new-conversation"]')).toBeVisible({ timeout: 15000 });
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation and extract the conversation ID
    await page.waitForURL(/\/chat\/([a-f0-9]+)/, { timeout: 30000 });
    const url = page.url();
    const conversationId = url.match(/\/chat\/([a-f0-9]+)/)?.[1];
    expect(conversationId).toBeTruthy();

    // Wait for this specific conversation item to appear
    const conversationItem = page.locator(`[data-testid="conversation-item-${conversationId}"]`);
    await expect(conversationItem).toBeVisible({ timeout: 15000 });

    // Hover to show actions and click edit within this specific item
    await conversationItem.hover();
    // Wait a moment for the edit button to appear after hover
    const editButton = conversationItem.locator(`[data-testid="conversation-edit-${conversationId}"]`);
    await expect(editButton).toBeVisible({ timeout: 5000 });
    await editButton.click();

    // Fill the title input
    await page.fill('[data-testid="conversation-title-input"]', 'My Test Conversation');
    await page.press('[data-testid="conversation-title-input"]', 'Enter');

    // Wait for the input to disappear (indicates save completed)
    await expect(page.locator('[data-testid="conversation-title-input"]')).not.toBeVisible({ timeout: 5000 });

    // Wait for cache invalidation and list refresh
    await page.waitForTimeout(1000);

    // Wait for the title to update (the mutation needs to complete and query needs to refetch)
    await expect(conversationItem.locator(`[data-testid="conversation-title-${conversationId}"]`)).toContainText('My Test Conversation', { timeout: 15000 });
    await page.screenshot({ path: 'images/conversations/03-renamed.png' });
  });

  test('user can archive conversation', async ({ page }) => {
    await page.goto('/chat');
    await waitForAppReady(page);

    // Count existing conversations before creating a new one
    const initialCount = await page.locator('[data-testid^="conversation-item-"]').count();

    await expect(page.locator('[data-testid="new-conversation"]')).toBeVisible({ timeout: 10000 });
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation and extract the conversation ID
    await page.waitForURL(/\/chat\/([a-f0-9]+)/, { timeout: 30000 });
    const url = page.url();
    const conversationId = url.match(/\/chat\/([a-f0-9]+)/)?.[1];
    expect(conversationId).toBeTruthy();

    // Wait for this specific conversation item to appear
    const conversationItem = page.locator(`[data-testid="conversation-item-${conversationId}"]`);
    await expect(conversationItem).toBeVisible({ timeout: 10000 });

    // Handle confirm dialog
    page.on('dialog', dialog => dialog.accept());

    // Hover to show actions and click archive within this specific item
    await conversationItem.hover();
    // Wait a moment for the archive button to appear after hover
    const archiveButton = conversationItem.locator(`[data-testid="conversation-archive-${conversationId}"]`);
    await expect(archiveButton).toBeVisible({ timeout: 5000 });
    await archiveButton.click();

    // Wait for the conversation list to update (the archived one should be gone)
    await expect(page.locator('[data-testid^="conversation-item-"]')).toHaveCount(initialCount, { timeout: 10000 });
    await page.screenshot({ path: 'images/conversations/04-archived.png' });
  });
});
