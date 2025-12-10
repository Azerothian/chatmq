# Task 014: cllm Error Handling & Retries

## Overview
Implement robust error handling and retry logic in cllm for graceful degradation and reliability.

## Dependencies
- Task 011: OpenAI integration
- Task 012: Streaming
- Task 013: MCP tools

## Acceptance Criteria
- [ ] Retry logic with exponential backoff
- [ ] Dead letter queue for failed jobs
- [ ] Error propagation to clients with context
- [ ] Graceful degradation on provider errors
- [ ] Circuit breaker for repeated failures

## Files to Modify/Create

### New Files
- `apps/cllm/src/errors/handler.ts` - Error handling utilities
- `apps/cllm/src/errors/handler.test.ts` - Error tests
- `apps/cllm/src/queue/retry.ts` - Retry configuration

### Modified Files
- `apps/cllm/src/index.ts` - Apply error handling
- `apps/cllm/src/openai/client.ts` - Add retry wrapper

## Implementation Details

### Retry Configuration
```typescript
interface RetryConfig {
  maxAttempts: number;      // Default: 3
  initialDelay: number;     // Default: 1000ms
  maxDelay: number;         // Default: 30000ms
  backoffMultiplier: number;// Default: 2
  retryableErrors: string[];// Error codes to retry
}

const defaultRetryConfig: RetryConfig = {
  maxAttempts: 3,
  initialDelay: 1000,
  maxDelay: 30000,
  backoffMultiplier: 2,
  retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'rate_limit_exceeded'],
};
```

### BullMQ Retry Settings
```typescript
const queueOptions: QueueOptions = {
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 1000,
  },
};

// Dead letter queue
const deadLetterQueue = new Queue('llm-requests-dlq', {
  connection: redis,
});
```

### Error Types
```typescript
enum LLMErrorCode {
  PROVIDER_ERROR = 'LLM_PROVIDER_ERROR',
  RATE_LIMITED = 'LLM_RATE_LIMITED',
  CONTEXT_TOO_LONG = 'LLM_CONTEXT_TOO_LONG',
  INVALID_REQUEST = 'LLM_INVALID_REQUEST',
  TOOL_EXECUTION_FAILED = 'LLM_TOOL_FAILED',
  TIMEOUT = 'LLM_TIMEOUT',
}

class LLMError extends AppError {
  constructor(
    code: LLMErrorCode,
    message: string,
    public retryable: boolean,
    public context?: Record<string, unknown>
  ) {
    super(message, code, retryable ? 503 : 400);
  }
}
```

### Circuit Breaker
```typescript
interface CircuitBreakerConfig {
  failureThreshold: number;  // Failures before open
  resetTimeout: number;      // Time before half-open
  halfOpenRequests: number;  // Requests to test in half-open
}

class CircuitBreaker {
  state: 'closed' | 'open' | 'half-open';

  async execute<T>(fn: () => Promise<T>): Promise<T>;
  recordSuccess(): void;
  recordFailure(): void;
}
```

### Error Propagation
```typescript
interface ClientError {
  code: string;
  message: string;
  retryable: boolean;
  retryAfter?: number;  // Seconds to wait before retry
}

function formatErrorForClient(error: Error): ClientError {
  if (error instanceof LLMError) {
    return {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      retryAfter: error.retryable ? calculateRetryDelay(error) : undefined,
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
    retryable: false,
  };
}
```

### Graceful Degradation
- Return cached response if available
- Suggest retry with smaller context
- Provide partial response if streaming fails mid-way

## Unit Tests
- [ ] Retry logic respects max attempts
- [ ] Exponential backoff calculated correctly
- [ ] Non-retryable errors fail immediately
- [ ] Dead letter queue receives failed jobs
- [ ] Circuit breaker opens after threshold
- [ ] Circuit breaker resets after timeout
- [ ] Error formatted correctly for client

**Coverage Target: 80%**

## E2E Tests
- [ ] Temporary failure retried successfully
- [ ] Rate limit handled with backoff
- [ ] Failed job appears in DLQ

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cllm
```

## On Completion
Update `docs/progress.md`:
- Mark task 014 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
