# E2E Test Infrastructure

This directory contains the end-to-end testing infrastructure for ChatMQ using Playwright.

## Structure

```
tests/e2e/
├── playwright.config.ts      # Playwright configuration
├── global-setup.ts           # Global setup (services health check, auth)
├── global-teardown.ts        # Global teardown (cleanup)
├── example.spec.ts           # Example test suite
├── helpers/
│   ├── auth.ts              # Authentication helpers
│   └── api.ts               # API helpers
└── fixtures/
    ├── test-data.ts         # Test data fixtures
    └── keycloak-realm.json  # Keycloak realm configuration
```

## Prerequisites

- Docker and Docker Compose installed
- pnpm package manager
- All ChatMQ services built (`pnpm build`)

## Running Tests

### Full E2E Test Suite

Run the complete E2E test suite with automatic setup and teardown:

```bash
pnpm test:e2e
```

This script will:
1. Start test dependencies (Redis, MongoDB, PostgreSQL, Keycloak)
2. Build all packages
3. Start the applications
4. Run Playwright tests
5. Clean up all services

### Run Specific Tests

```bash
pnpm test:e2e --grep "should load the homepage"
```

### List Available Tests

```bash
pnpm test:e2e --list
```

### Run in UI Mode

```bash
pnpm playwright test --ui
```

### Run with Debug

```bash
pnpm playwright test --debug
```

## Configuration

### Environment Variables

Test environment variables are defined in `.env.test`:

- `NODE_ENV=test`
- Database connection strings
- Keycloak configuration
- Service ports

### Playwright Config

Key settings in `playwright.config.ts`:

- **baseURL**: `http://localhost:3000`
- **screenshot**: Enabled for all tests
- **video**: Recorded on first retry
- **trace**: Enabled on first retry
- **reports**: HTML and JUnit formats

## Test Fixtures

### Authentication

The global setup creates a test user and saves the authentication state to `auth-state.json`. Tests can use this state via the `useAuthState()` helper.

### Test Data

Pre-defined test users, conversations, and messages are available in `fixtures/test-data.ts`:

```typescript
import { testUsers, testConversations, testMessages } from './fixtures/test-data';
```

### Keycloak Realm

A pre-configured Keycloak realm with test users is imported automatically when the Keycloak container starts. Users are defined in `fixtures/keycloak-realm.json`.

## Helpers

### Authentication Helpers

```typescript
import { loginAs, useAuthState, logout, isAuthenticated } from './helpers/auth';

// Login as a specific user
await loginAs(page, 'testuser', 'testpassword');

// Use saved authentication state
await useAuthState(page);

// Logout
await logout(page);

// Check if authenticated
const authenticated = await isAuthenticated(page);
```

### API Helpers

```typescript
import { healthCheck, createTestUser, createTestConversation } from './helpers/api';

// Check service health
const healthy = await healthCheck(request, 'http://localhost:8000');

// Create test user
const user = await createTestUser(request, {
  username: 'newuser',
  email: 'newuser@test.com',
  password: 'password',
});

// Create test conversation
const conversation = await createTestConversation(request, {
  name: 'Test Chat',
  participantIds: ['user1', 'user2'],
});
```

## Test Reports

### HTML Report

After tests run, view the HTML report:

```bash
pnpm playwright show-report
```

### JUnit Report

JUnit XML reports are saved to `test-results/junit.xml` for CI/CD integration.

### Screenshots

Screenshots are saved to the `images/` directory for each test step.

### Videos

Videos are recorded for failed tests and saved to the `images/` directory.

## Docker Compose for Tests

The `docker-compose.test.yml` file defines isolated test dependencies:

- **Redis**: Message queue and caching
- **MongoDB**: Message storage
- **PostgreSQL**: User and conversation data
- **Keycloak**: Authentication and user management

All services include health checks to ensure they're ready before tests run.

## Writing Tests

### Basic Test

```typescript
import { test, expect } from '@playwright/test';

test('should do something', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('ChatMQ');
});
```

### Authenticated Test

```typescript
import { test, expect } from '@playwright/test';
import { useAuthState } from './helpers/auth';

test.describe('Protected routes', () => {
  test.beforeEach(async ({ page }) => {
    await useAuthState(page);
  });

  test('should access chat', async ({ page }) => {
    await page.goto('/chat');
    await expect(page).toHaveURL(/.*chat/);
  });
});
```

### API Test

```typescript
import { test, expect } from '@playwright/test';

test('should create conversation via API', async ({ request }) => {
  const response = await request.post('/api/conversations', {
    data: {
      name: 'New Chat',
      participantIds: ['user1', 'user2'],
    },
  });

  expect(response.ok()).toBeTruthy();
  const data = await response.json();
  expect(data.name).toBe('New Chat');
});
```

## Troubleshooting

### Services Not Healthy

If services fail to become healthy:

```bash
# Check service logs
docker compose -f docker-compose.test.yml logs

# Restart services
docker compose -f docker-compose.test.yml down
docker compose -f docker-compose.test.yml up -d
```

### Auth State Issues

If authentication state is not working:

```bash
# Remove old auth state
rm auth-state.json

# Re-run tests to regenerate
pnpm test:e2e
```

### Port Conflicts

If ports are already in use, update the ports in `docker-compose.test.yml` and `.env.test`.

## CI/CD Integration

The E2E test infrastructure is designed for CI/CD:

- Uses `CI` environment variable to adjust retry and worker settings
- Generates JUnit XML reports for test result parsing
- All output is saved to standard directories
- Script exits with appropriate error codes

Example GitHub Actions usage:

```yaml
- name: Run E2E Tests
  run: pnpm test:e2e

- name: Upload Test Results
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: playwright-report
    path: playwright-report/
```
