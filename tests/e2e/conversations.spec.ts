import { test, expect } from '@playwright/test';

test.describe('Conversations', () => {
  test.use({ storageState: 'auth-state.json' });

  test('user can create new conversation', async ({ page }) => {
    await page.goto('/chat');
    await page.screenshot({ path: 'images/conversations/01-chat-page.png' });

    await page.click('[data-testid="new-conversation"]');
    await page.screenshot({ path: 'images/conversations/02-new-conversation.png' });

    await expect(page.locator('[data-testid="conversation-item"]')).toHaveCount(1);
  });

  test('user can rename conversation', async ({ page }) => {
    await page.goto('/chat');

    // Create conversation first
    await page.click('[data-testid="new-conversation"]');

    // Double-click to edit
    await page.dblclick('[data-testid="conversation-title"]');
    await page.fill('[data-testid="title-input"]', 'My Test Conversation');
    await page.press('[data-testid="title-input"]', 'Enter');

    await page.screenshot({ path: 'images/conversations/03-renamed.png' });
    await expect(page.locator('[data-testid="conversation-title"]')).toHaveText('My Test Conversation');
  });

  test('user can archive conversation', async ({ page }) => {
    await page.goto('/chat');

    await page.click('[data-testid="new-conversation"]');
    await page.click('[data-testid="conversation-menu"]');
    await page.click('[data-testid="archive-conversation"]');

    await page.screenshot({ path: 'images/conversations/04-archived.png' });
    await expect(page.locator('[data-testid="conversation-item"]')).toHaveCount(0);
  });
});
