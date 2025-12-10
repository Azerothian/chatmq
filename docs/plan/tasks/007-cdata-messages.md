# Task 007: cdata Message CRUD

## Overview
Implement message CRUD operations in cdata for storing conversation messages with proper authorization.

## Dependencies
- Task 006: Conversation CRUD (messages belong to conversations)

## Acceptance Criteria
- [ ] Create messages in conversation
- [ ] List messages in conversation
- [ ] Get single message by ID
- [ ] Authorization through conversation ownership
- [ ] Support for different message roles

## Files to Modify/Create

### New Files
- `apps/cdata/src/handlers/messages.ts` - Message handlers
- `apps/cdata/src/handlers/messages.test.ts` - Handler tests

### Modified Files
- `apps/cdata/src/index.ts` - Register message handlers
- `packages/shared/src/types/index.ts` - Message types

## Implementation Details

### Message Schema (MongoDB)
```typescript
interface Message {
  _id: ObjectId;
  conversationId: ObjectId;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  timestamp: Date;
  tokens?: number;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
}

interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

interface ToolResult {
  toolCallId: string;
  content: string;
  isError?: boolean;
}
```

### Functions
```typescript
// data.message.create
async function createMessage(
  params: {
    conversationId: string;
    role: MessageRole;
    content: string;
    tokens?: number;
    toolCalls?: ToolCall[];
    toolResults?: ToolResult[];
  },
  context: UserContext
): Promise<Message>;

// data.message.list
async function listMessages(
  params: {
    conversationId: string;
    limit?: number;
    before?: string;  // Cursor for pagination
  },
  context: UserContext
): Promise<{ messages: Message[]; hasMore: boolean }>;

// data.message.get
async function getMessage(
  params: { id: string },
  context: UserContext
): Promise<Message>;
```

### Authorization
- Check user owns the parent conversation
- Admin bypasses ownership check
- 404 for non-existent or unauthorized access

### Performance
- Index on `conversationId` + `timestamp`
- Pagination for large conversations
- Consider message count limits per conversation

## Unit Tests
- [ ] Create message adds to conversation
- [ ] Create message validates conversation ownership
- [ ] List messages returns in order
- [ ] List messages respects pagination
- [ ] Get message validates ownership
- [ ] Tool calls and results stored correctly
- [ ] Admin can access any message

**Coverage Target: 80%**

## E2E Tests
- [ ] User can add messages to own conversation
- [ ] User cannot add messages to other's conversation
- [ ] Message list is paginated correctly
- [ ] Tool calls displayed in message

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cdata
```

## On Completion
Update `docs/progress.md`:
- Mark task 007 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
