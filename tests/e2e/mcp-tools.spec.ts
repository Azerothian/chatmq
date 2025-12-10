import { test, expect } from '@playwright/test';

test.describe('MCP Tools', () => {
  test.use({ storageState: 'auth-state.json' });

  test('MCP servers displayed in UI', async ({ page }) => {
    await page.goto('/chat');

    await expect(page.locator('[data-testid="mcp-servers"]')).toBeVisible();
    await page.screenshot({ path: 'images/mcp/01-servers-list.png' });
  });

  test('tool execution displayed in message', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-conversation"]');

    // Ask something that triggers tool use
    await page.fill('[data-testid="message-input"]', 'List the open issues in owner/repo');
    await page.click('[data-testid="send-button"]');

    // Wait for tool call display
    await expect(page.locator('[data-testid="tool-call"]')).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/mcp/02-tool-call.png' });

    // Wait for tool result
    await expect(page.locator('[data-testid="tool-result"]')).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'images/mcp/03-tool-result.png' });
  });
});
