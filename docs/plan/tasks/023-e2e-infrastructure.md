# Task 023: E2E Test Infrastructure

## Overview
Set up end-to-end testing infrastructure using Playwright with Docker Compose for dependencies.

## Dependencies
- All Phase 1-5 tasks should be complete for full E2E testing

## Acceptance Criteria
- [ ] Playwright configured for browser testing
- [ ] Docker Compose for test dependencies
- [ ] Test script that starts/stops services
- [ ] Screenshot capture for each step
- [ ] Video recording for failed tests
- [ ] HTML and JUnit reports

## Files to Create

### Infrastructure Structure
```
/
├── scripts/
│   └── e2e-tests.sh
├── tests/
│   └── e2e/
│       ├── playwright.config.ts
│       ├── global-setup.ts
│       ├── global-teardown.ts
│       ├── fixtures/
│       │   └── test-data.ts
│       └── helpers/
│           ├── auth.ts
│           └── api.ts
├── docker-compose.test.yml
└── .env.test
```

## Implementation Details

### Playwright Configuration
```typescript
// tests/e2e/playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'on',
    video: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  outputDir: 'images',
});
```

### Global Setup
```typescript
// tests/e2e/global-setup.ts
import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  // Wait for services to be healthy
  await waitForServices();

  // Seed test data
  await seedTestData();

  // Create test user and get auth state
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // Login to Keycloak and save auth state
  await page.goto('http://localhost:3000/login');
  await page.fill('[name="username"]', 'testuser');
  await page.fill('[name="password"]', 'testpassword');
  await page.click('button[type="submit"]');
  await page.waitForURL('http://localhost:3000/chat');

  await page.context().storageState({ path: 'auth-state.json' });
  await browser.close();
}

async function waitForServices() {
  const services = [
    { name: 'cserv', url: 'http://localhost:8000/health' },
    { name: 'cwebchat', url: 'http://localhost:3000' },
    { name: 'keycloak', url: 'http://localhost:8080' },
  ];

  for (const service of services) {
    let healthy = false;
    for (let i = 0; i < 30; i++) {
      try {
        const response = await fetch(service.url);
        if (response.ok) {
          healthy = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!healthy) throw new Error(`${service.name} not healthy`);
  }
}

export default globalSetup;
```

### Docker Compose Test
```yaml
# docker-compose.test.yml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  mongodb:
    image: mongo:7
    ports:
      - "27017:27017"
    environment:
      MONGO_INITDB_ROOT_USERNAME: test
      MONGO_INITDB_ROOT_PASSWORD: test

  postgres:
    image: postgres:16-alpine
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: test
      POSTGRES_PASSWORD: test
      POSTGRES_DB: chatmq_test

  keycloak:
    image: quay.io/keycloak/keycloak:26.0
    ports:
      - "8080:8080"
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    command: start-dev --import-realm
    volumes:
      - ./tests/e2e/fixtures/keycloak-realm.json:/opt/keycloak/data/import/realm.json
```

### Test Script
```bash
#!/bin/bash
# scripts/e2e-tests.sh
set -e

echo "Starting test dependencies..."
docker compose -f docker-compose.test.yml up -d

echo "Waiting for services to be healthy..."
sleep 10

echo "Starting applications..."
pnpm --filter @chatmq/cserv dev &
pnpm --filter @chatmq/cdata dev &
pnpm --filter @chatmq/cllm dev &
pnpm --filter @chatmq/cwebchat dev &

sleep 15

echo "Running E2E tests..."
pnpm playwright test "$@"
TEST_EXIT_CODE=$?

echo "Stopping applications..."
pkill -f "tsx watch" || true

echo "Stopping test dependencies..."
docker compose -f docker-compose.test.yml down

exit $TEST_EXIT_CODE
```

### Auth Helper
```typescript
// tests/e2e/helpers/auth.ts
import { Page } from '@playwright/test';

export async function loginAs(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.fill('[name="username"]', username);
  await page.fill('[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('/chat');
}

export async function useAuthState(page: Page) {
  await page.context().addCookies(
    JSON.parse(fs.readFileSync('auth-state.json', 'utf-8')).cookies
  );
}
```

### Environment File
```bash
# .env.test
NODE_ENV=test
CSERV_PORT=8000
MONGODB_URI=mongodb://test:test@localhost:27017/chatmq_test
POSTGRES_URI=postgresql://test:test@localhost:5432/chatmq_test
REDIS_URI=redis://localhost:6379
KEYCLOAK_ISSUER=http://localhost:8080/realms/chatmq-test
```

## Unit Tests
N/A - This is infrastructure setup

## E2E Tests
- [ ] Global setup completes successfully
- [ ] Services become healthy
- [ ] Auth state saved and reusable

## Regression Checks
```bash
pnpm build
./scripts/e2e-tests.sh --list  # List available tests
```

## On Completion
Update `docs/progress.md`:
- Mark task 023 as `[x]`
- Mark E2E Tests as `[x]`
- Add regression test row
- Update summary counts
