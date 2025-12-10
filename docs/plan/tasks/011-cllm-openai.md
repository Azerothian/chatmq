# Task 011: cllm OpenAI Integration

## Overview
Implement OpenAI-compatible chat completion API integration in cllm using the configured endpoint.

## Dependencies
- Task 001: Shared utilities
- Task 002: RPC proxy

## Acceptance Criteria
- [ ] OpenAI-compatible chat completion requests
- [ ] Support for multiple models
- [ ] Request queuing via BullMQ
- [ ] Proper error handling for API failures
- [ ] Token counting and tracking

## Files to Modify/Create

### New Files
- `apps/cllm/src/openai/client.ts` - OpenAI API client
- `apps/cllm/src/openai/client.test.ts` - Client tests
- `apps/cllm/src/openai/types.ts` - OpenAI types

### Modified Files
- `apps/cllm/src/index.ts` - Integrate OpenAI client
- `apps/cllm/package.json` - Add openai SDK if needed

## Implementation Details

### OpenAI Client
```typescript
interface OpenAIConfig {
  baseUrl: string;      // http://10.1.3.26:8000/v1/
  apiKey?: string;      // Optional if local
  defaultModel: string;
  timeout: number;
}

class OpenAIClient {
  async chatCompletion(request: ChatRequest): Promise<ChatResponse>;
  async listModels(): Promise<Model[]>;
}
```

### Chat Request/Response
```typescript
interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  tools?: Tool[];
  tool_choice?: 'auto' | 'none' | { type: 'function'; function: { name: string } };
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

interface ChatResponse {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: Choice[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}
```

### BullMQ Integration
```typescript
// Job data structure
interface LLMJob {
  requestId: string;
  messages: ChatMessage[];
  model?: string;
  options?: ChatOptions;
  context: UserContext;
}

// Process job
worker.process(async (job: Job<LLMJob>) => {
  const response = await openai.chatCompletion({
    model: job.data.model || config.defaultModel,
    messages: job.data.messages,
    ...job.data.options,
  });
  return response;
});
```

### Models List
```typescript
// models.list function
async function listModels(): Promise<Model[]> {
  const response = await openai.listModels();
  return response.data;
}
```

## Unit Tests
- [ ] Chat completion returns valid response
- [ ] Chat completion handles API errors
- [ ] Models list returns available models
- [ ] Token usage tracked correctly
- [ ] Request timeout handled
- [ ] Invalid model returns error

**Coverage Target: 80%**

## E2E Tests
- [ ] Chat request returns response
- [ ] Models endpoint lists models
- [ ] Large conversation handled correctly

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cllm
```

## On Completion
Update `docs/progress.md`:
- Mark task 011 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
