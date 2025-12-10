# Task 012: cllm Streaming Responses

## Overview
Implement streaming chat completion responses for real-time token delivery to clients.

## Dependencies
- Task 011: OpenAI integration

## Acceptance Criteria
- [ ] Stream tokens as they're generated
- [ ] Tokens per second calculation
- [ ] Stream events via SocketCluster channels
- [ ] Handle stream interruption gracefully
- [ ] Support for both streaming and non-streaming modes

## Files to Modify/Create

### New Files
- `apps/cllm/src/openai/streaming.ts` - Stream handling
- `apps/cllm/src/openai/streaming.test.ts` - Stream tests

### Modified Files
- `apps/cllm/src/openai/client.ts` - Add streaming method
- `apps/cllm/src/index.ts` - Handle streaming RPC

## Implementation Details

### Streaming API
```typescript
interface StreamOptions {
  onToken: (token: string) => void;
  onToolCall: (toolCall: ToolCall) => void;
  onComplete: (response: ChatResponse) => void;
  onError: (error: Error) => void;
}

async function streamChatCompletion(
  request: ChatRequest,
  options: StreamOptions
): Promise<void>;
```

### Stream Event Types
```typescript
interface StreamEvent {
  type: 'token' | 'tool_call' | 'complete' | 'error';
  data: unknown;
  timestamp: number;
}

interface TokenEvent {
  type: 'token';
  data: {
    content: string;
    index: number;
  };
}

interface CompleteEvent {
  type: 'complete';
  data: {
    response: ChatResponse;
    tokensPerSecond: number;
  };
}
```

### SocketCluster Channel
```typescript
// Channel name format: `stream:${requestId}`
// Client subscribes to channel before making request
// Server publishes events to channel

async function handleStreamingRequest(
  request: StreamingChatRequest,
  socket: AGServerSocket
): Promise<void> {
  const channelName = `stream:${request.requestId}`;

  await streamChatCompletion(request, {
    onToken: (token) => {
      socket.transmit(channelName, { type: 'token', data: { content: token } });
    },
    onComplete: (response) => {
      socket.transmit(channelName, { type: 'complete', data: response });
    },
    onError: (error) => {
      socket.transmit(channelName, { type: 'error', data: { message: error.message } });
    },
  });
}
```

### Tokens Per Second
```typescript
function calculateTokensPerSecond(
  tokenCount: number,
  startTime: number,
  endTime: number
): number {
  const durationSeconds = (endTime - startTime) / 1000;
  return tokenCount / durationSeconds;
}
```

### Metrics Update
- Update `llm_tokens_per_second` gauge during streaming
- Track streaming vs non-streaming request counts

## Unit Tests
- [ ] Stream delivers tokens in order
- [ ] Tokens per second calculated correctly
- [ ] Stream handles interruption
- [ ] Complete event includes full response
- [ ] Error event propagates error details

**Coverage Target: 80%**

## E2E Tests
- [ ] Client receives streaming tokens
- [ ] Tokens per second displayed in UI
- [ ] Stream can be cancelled

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cllm
```

## On Completion
Update `docs/progress.md`:
- Mark task 012 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
