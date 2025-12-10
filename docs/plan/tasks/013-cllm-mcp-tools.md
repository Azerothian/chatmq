# Task 013: cllm MCP Tool Execution

## Overview
Implement MCP tool call interception and execution routing in cllm for function calling capabilities.

## Dependencies
- Task 011: OpenAI integration (for tool calls in responses)
- Task 004: RBAC (for permission checking)

## Acceptance Criteria
- [ ] Intercept tool calls from LLM responses
- [ ] Route tool requests via cserv to MCP servers
- [ ] Inject tool results back into LLM context
- [ ] RBAC check on tool execution
- [ ] Handle tool execution errors

## Files to Modify/Create

### New Files
- `apps/cllm/src/mcp/executor.ts` - Tool execution logic
- `apps/cllm/src/mcp/executor.test.ts` - Executor tests
- `apps/cllm/src/mcp/types.ts` - MCP types

### Modified Files
- `apps/cllm/src/openai/client.ts` - Handle tool_calls in response
- `apps/cllm/src/index.ts` - Integrate tool execution

## Implementation Details

### Tool Execution Flow
```
1. LLM response contains tool_calls
2. For each tool_call:
   a. Check RBAC permissions for tool
   b. Route to cserv via RPC
   c. Wait for tool result
3. Add tool results to messages
4. Continue LLM generation with results
```

### MCP Executor
```typescript
interface ToolExecutionContext {
  userContext: UserContext;
  socket: AGClientSocket;
  correlationId: string;
}

class MCPExecutor {
  async executeToolCall(
    toolCall: ToolCall,
    context: ToolExecutionContext
  ): Promise<ToolResult>;

  async executeToolCalls(
    toolCalls: ToolCall[],
    context: ToolExecutionContext
  ): Promise<ToolResult[]>;
}
```

### RBAC Integration
```typescript
async function checkToolPermission(
  toolName: string,
  userContext: UserContext
): Promise<boolean> {
  // Map tool name to required permission
  // e.g., 'github.issues.create' -> 'mcp.github.write'
  const permission = getToolPermission(toolName);
  return userContext.permissions.includes(permission) ||
         userContext.roles.includes('admin');
}
```

### Tool Call/Result Format
```typescript
interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;  // JSON string
  };
}

interface ToolResult {
  tool_call_id: string;
  role: 'tool';
  content: string;  // Result as string
}
```

### Error Handling
```typescript
interface ToolError {
  toolCallId: string;
  error: {
    code: string;
    message: string;
  };
}

// Return error as tool result for LLM to handle
function createErrorResult(toolCallId: string, error: Error): ToolResult {
  return {
    tool_call_id: toolCallId,
    role: 'tool',
    content: JSON.stringify({ error: error.message }),
  };
}
```

### Conversation Loop
```typescript
async function processWithTools(
  messages: ChatMessage[],
  context: UserContext
): Promise<ChatResponse> {
  let response = await openai.chatCompletion({ messages });

  while (response.choices[0].finish_reason === 'tool_calls') {
    const toolCalls = response.choices[0].message.tool_calls;
    const results = await executor.executeToolCalls(toolCalls, context);

    messages.push(response.choices[0].message);
    messages.push(...results);

    response = await openai.chatCompletion({ messages });
  }

  return response;
}
```

## Unit Tests
- [ ] Tool calls extracted from response
- [ ] RBAC check performed before execution
- [ ] Unauthorized tool returns error result
- [ ] Tool results added to context
- [ ] Loop continues until no more tool calls
- [ ] Tool execution timeout handled

**Coverage Target: 80%**

## E2E Tests
- [ ] LLM can call MCP tool
- [ ] Tool result used in response
- [ ] Unauthorized user blocked from tool

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cllm
```

## On Completion
Update `docs/progress.md`:
- Mark task 013 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
