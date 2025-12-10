# Task 024: E2E Test Suite

## Overview
Implement comprehensive E2E test suite covering all major user flows.

## Dependencies
- Task 023: E2E infrastructure

## Acceptance Criteria
- [ ] Authentication flow tests
- [ ] Conversation management tests
- [ ] Chat functionality tests
- [ ] MCP tool execution tests
- [ ] Error handling tests
- [ ] All tests have screenshots

## Files to Create

### Test Files
```
tests/e2e/
├── auth.spec.ts
├── conversations.spec.ts
├── chat.spec.ts
├── mcp-tools.spec.ts
└── error-handling.spec.ts
```

## Implementation Details

### Authentication Tests
```typescript
// tests/e2e/auth.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('user can log in via Keycloak', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);

    await page.screenshot({ path: 'images/auth/01-login-page.png' });

    await page.fill('[name="username"]', 'testuser');
    await page.fill('[name="password"]', 'testpassword');
    await page.screenshot({ path: 'images/auth/02-credentials-entered.png' });

    await page.click('button[type="submit"]');
    await page.waitForURL('/chat');

    await page.screenshot({ path: 'images/auth/03-logged-in.png' });
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
  });

  test('user can log out', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="logout-button"]');
    await expect(page).toHaveURL(/\/login/);
  });

  test('protected routes redirect to login', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/chat');
    await expect(page).toHaveURL(/\/login/);
  });
});
```

### Conversation Tests
```typescript
// tests/e2e/conversations.spec.ts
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
```

### Chat Tests
```typescript
// tests/e2e/chat.spec.ts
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
```

### MCP Tools Tests
```typescript
// tests/e2e/mcp-tools.spec.ts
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
```

### Error Handling Tests
```typescript
// tests/e2e/error-handling.spec.ts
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
```

## Unit Tests
N/A - These are E2E tests

## E2E Tests
All tests in this task ARE E2E tests.

## Regression Checks
```bash
pnpm build
./scripts/e2e-tests.sh
```

## On Completion
Update `docs/progress.md`:
- Mark task 024 as `[x]`
- Mark E2E Tests as `[x]`
- Add regression test row
- Update summary counts
