# Task 006: cdata Conversation CRUD

## Overview
Implement conversation CRUD operations in cdata with MongoDB storage and proper authorization checks.

## Dependencies
- Task 001: Shared utilities (for logging, errors)
- Task 002: RPC proxy (for cserv communication)

## Acceptance Criteria
- [ ] Create new conversations
- [ ] Get conversation by ID
- [ ] List conversations for user
- [ ] Update conversation metadata
- [ ] Archive conversations
- [ ] Ownership checks for user role
- [ ] Admin bypass for all operations

## Files to Modify/Create

### New Files
- `apps/cdata/src/handlers/conversations.ts` - Conversation handlers
- `apps/cdata/src/handlers/conversations.test.ts` - Handler tests
- `apps/cdata/src/db/mongodb.ts` - MongoDB connection helper
- `apps/cdata/src/db/collections.ts` - Collection definitions

### Modified Files
- `apps/cdata/src/index.ts` - Register handlers for procedures
- `packages/shared/src/types/index.ts` - Conversation types

## Implementation Details

### Conversation Schema (MongoDB)
```typescript
interface Conversation {
  _id: ObjectId;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  title: string;
  metadata: {
    workflowState?: string;
    mcpServersUsed: string[];
    totalTokens: number;
  };
  status: 'active' | 'archived';
}
```

### Functions
```typescript
// data.conversation.create
async function createConversation(
  params: { title?: string },
  context: UserContext
): Promise<Conversation>;

// data.conversation.get
async function getConversation(
  params: { id: string },
  context: UserContext
): Promise<Conversation>;

// data.conversation.list
async function listConversations(
  params: { status?: string; limit?: number; offset?: number },
  context: UserContext
): Promise<{ conversations: Conversation[]; total: number }>;

// data.conversation.update
async function updateConversation(
  params: { id: string; title?: string; metadata?: Partial<Metadata> },
  context: UserContext
): Promise<Conversation>;

// data.conversation.archive
async function archiveConversation(
  params: { id: string },
  context: UserContext
): Promise<{ success: boolean }>;
```

### Authorization
- User role: Can only access own conversations (`userId === context.userId`)
- Admin role: Can access all conversations
- Return 403 for unauthorized access
- Return 404 if conversation not found (not 403 to avoid enumeration)

## Unit Tests
- [ ] Create conversation sets userId from context
- [ ] Get conversation returns correct data
- [ ] Get conversation returns 404 for non-existent
- [ ] Get conversation returns 404 for other user's data (user role)
- [ ] List conversations filters by userId (user role)
- [ ] List conversations returns all (admin role)
- [ ] Update conversation works for owner
- [ ] Archive conversation works for owner
- [ ] Admin can access any conversation

**Coverage Target: 80%**

## E2E Tests
- [ ] User can create and retrieve conversation
- [ ] User cannot see other users' conversations
- [ ] Admin can see all conversations
- [ ] Archived conversations excluded from default list

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cdata
```

## On Completion
Update `docs/progress.md`:
- Mark task 006 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
