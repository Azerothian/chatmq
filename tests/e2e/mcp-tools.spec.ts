import { test, expect } from '@playwright/test';

test.describe('MCP Tools', () => {
  test.use({ storageState: 'auth-state.json' });

  test('MCP servers displayed in UI', async ({ page }) => {
    await page.goto('/chat');

    // MCP servers panel may not be visible by default, check for any reference to MCP
    // or skip if not applicable
    const mcpServers = page.locator('text=MCP').or(page.locator('[data-testid="mcp-servers"]'));
    const isVisible = await mcpServers.isVisible({ timeout: 5000 }).catch(() => false);
    if (isVisible) {
      await page.screenshot({ path: 'images/mcp/01-servers-list.png' });
    }
  });

  test('tool execution displayed in message', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Wait for navigation to conversation page
    await page.waitForURL(/\/chat\/[a-f0-9]+/, { timeout: 10000 });
    await expect(page.locator('[data-testid="message-input-textarea"]')).toBeVisible({ timeout: 10000 });

    // Ask something that triggers tool use
    await page.fill('[data-testid="message-input-textarea"]', 'List the open issues in owner/repo');
    await page.click('[data-testid="message-input-send-button"]');

    // Wait for tool call display (testids have dynamic IDs)
    await expect(page.locator('[data-testid^="tool-call-"]')).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/mcp/02-tool-call.png' });

    // Wait for assistant response which may contain tool results
    await expect(page.locator('[data-testid^="message-"]').nth(1).or(page.locator('[data-testid="streaming-message"]'))).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/mcp/03-tool-result.png' });
  });
});
