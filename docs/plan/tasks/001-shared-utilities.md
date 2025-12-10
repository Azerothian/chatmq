# Task 001: Shared Utilities

## Overview
Create shared utilities in `packages/shared` for logging, error handling, and common types used across all applications.

## Dependencies
- None (foundation task)

## Acceptance Criteria
- [ ] Structured JSON logger with correlation ID support
- [ ] Typed error classes with error codes
- [ ] Test data factories for unit tests
- [ ] All exports available from `@chatmq/shared`

## Files to Modify/Create

### New Files
- `packages/shared/src/logger.ts` - Structured logging utility
- `packages/shared/src/errors.ts` - Typed error classes
- `packages/shared/src/factories.ts` - Test data factories
- `packages/shared/src/logger.test.ts` - Logger tests
- `packages/shared/src/errors.test.ts` - Error tests

### Modified Files
- `packages/shared/src/index.ts` - Export new modules
- `packages/shared/package.json` - Add dependencies if needed

## Implementation Details

### Logger
```typescript
interface LogContext {
  correlationId?: string;
  userId?: string;
  service: string;
  [key: string]: unknown;
}

type LogLevel = 'error' | 'warn' | 'info' | 'debug';

function createLogger(service: string): Logger;
```

### Errors
```typescript
class AppError extends Error {
  code: string;
  statusCode: number;
  context?: Record<string, unknown>;
}

class ValidationError extends AppError {}
class AuthenticationError extends AppError {}
class AuthorizationError extends AppError {}
class NotFoundError extends AppError {}
class ServiceUnavailableError extends AppError {}
```

### Factories
```typescript
function createTestUser(overrides?: Partial<User>): User;
function createTestConversation(overrides?: Partial<Conversation>): Conversation;
function createTestMessage(overrides?: Partial<Message>): Message;
```

## Unit Tests
- [ ] Logger outputs valid JSON
- [ ] Logger includes correlation ID when provided
- [ ] Logger respects log levels
- [ ] Error classes have correct codes and status codes
- [ ] Factories create valid test data
- [ ] Factories apply overrides correctly

**Coverage Target: 80%**

## E2E Tests
N/A - This is a library package

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/shared
```

## On Completion
Update `docs/progress.md`:
- Mark task 001 as `[x]`
- Mark Unit Tests as `[x]`
- Add regression test row
- Update summary counts
