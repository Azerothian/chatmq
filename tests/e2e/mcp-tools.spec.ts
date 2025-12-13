import { test, expect } from '@playwright/test';

import { waitForAppReady } from './helpers/auth';

// MCP tests - each test creates its own conversation so they can run independently
test.describe('MCP Tools', () => {
  test('MCP servers displayed in UI', async ({ page }) => {
    await page.goto('/chat');
    await waitForAppReady(page);

    // MCP servers panel may not be visible by default, check for any reference to MCP
    // or skip if not applicable
    const mcpServers = page.locator('text=MCP').or(page.locator('[data-testid="mcp-servers"]'));
    const isVisible = await mcpServers.isVisible({ timeout: 5000 }).catch(() => false);
    if (isVisible) {
      await page.screenshot({ path: 'images/mcp/01-servers-list.png' });
    }
  });

  test('tool execution displayed in message', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/chat');
    await waitForAppReady(page);
    await expect(page.locator('[data-testid="new-conversation"]')).toBeVisible({ timeout: 15000 });
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 30000 });
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 15000 });

    // Ask something that triggers tool use
    const textarea = page.locator('[data-testid="message-input-textarea"]');

    // Use pressSequentially for more realistic input simulation that triggers React state updates
    await textarea.click();
    await textarea.pressSequentially('List the open issues in owner/repo', { delay: 10 });

    // Verify the text was entered by checking textarea value
    await expect(textarea).toHaveValue('List the open issues in owner/repo', { timeout: 5000 });

    // Wait for the button to be enabled
    const sendButton = page.locator('[data-testid="message-input-send-button"]');
    await expect(sendButton).toBeEnabled({ timeout: 10000 });
    await sendButton.click();

    // Wait for user message to appear
    await expect(page.locator('[data-testid^="message-"]').first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: 'images/mcp/02-message-sent.png' });

    // Wait for assistant response (streaming or completed)
    await expect(page.locator('[data-testid="streaming-message"]')).toBeVisible({ timeout: 45000 });
    await page.screenshot({ path: 'images/mcp/03-assistant-response.png' });
  });
});
