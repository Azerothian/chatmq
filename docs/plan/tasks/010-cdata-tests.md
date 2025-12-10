# Task 010: cdata Unit Tests

## Overview
Comprehensive unit test suite for cdata ensuring 80% code coverage with mocked database connections.

## Dependencies
- Task 006: Conversations
- Task 007: Messages
- Task 008: Users
- Task 009: Migrations

## Acceptance Criteria
- [ ] 80% code coverage across cdata
- [ ] All handlers have tests
- [ ] Database operations mocked
- [ ] Error cases covered
- [ ] Authorization edge cases tested

## Files to Modify/Create

### New Files
- `apps/cdata/src/test/setup.ts` - Test setup and mocks
- `apps/cdata/src/test/factories.ts` - Test data factories
- `apps/cdata/vitest.config.ts` - Vitest configuration

### Modified Files
- `apps/cdata/package.json` - Add vitest, coverage deps

## Implementation Details

### Test Setup
```typescript
// apps/cdata/src/test/setup.ts
import { vi } from 'vitest';

// Mock MongoDB
export const mockCollection = {
  findOne: vi.fn(),
  find: vi.fn(),
  insertOne: vi.fn(),
  updateOne: vi.fn(),
  deleteOne: vi.fn(),
};

export const mockDb = {
  collection: vi.fn(() => mockCollection),
};

// Mock PostgreSQL
export const mockPool = {
  query: vi.fn(),
  connect: vi.fn(),
};
```

### Test Factories
```typescript
// apps/cdata/src/test/factories.ts
import { createTestConversation, createTestMessage, createTestUser } from '@chatmq/shared';

export function mockUserContext(overrides?: Partial<UserContext>): UserContext {
  return {
    userId: 'test-user-id',
    email: 'test@example.com',
    roles: ['user'],
    permissions: ['authenticated'],
    anonymous: false,
    ...overrides,
  };
}

export function mockAdminContext(): UserContext {
  return mockUserContext({ roles: ['admin'] });
}
```

### Vitest Configuration
```typescript
// apps/cdata/vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      threshold: {
        global: {
          branches: 80,
          functions: 80,
          lines: 80,
          statements: 80,
        },
      },
    },
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

### Test Categories

#### Conversation Tests
- Create: valid input, missing fields, context extraction
- Get: found, not found, unauthorized
- List: filtering, pagination, admin access
- Update: valid, unauthorized, not found
- Archive: success, already archived, unauthorized

#### Message Tests
- Create: valid, invalid conversation, unauthorized
- List: pagination, ordering, empty
- Get: found, not found, unauthorized

#### User Tests
- Get: existing, auto-create, unauthorized
- Update: valid preferences, partial update, unauthorized

#### Authorization Tests
- User accessing own data
- User blocked from other's data
- Admin accessing any data
- Anonymous blocked from auth-required

## Unit Tests
- [ ] All handlers have happy path tests
- [ ] All handlers have error case tests
- [ ] Authorization logic fully tested
- [ ] Database errors handled gracefully
- [ ] Input validation tested

**Coverage Target: 80%**

## E2E Tests
N/A - This task is about unit tests

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cdata --coverage
```

## On Completion
Update `docs/progress.md`:
- Mark task 010 as `[x]`
- Mark Unit Tests as `[x]`
- Add regression test row with coverage percentage
- Update summary counts
