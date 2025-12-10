# Task 017: cwebchat Conversation UI

## Overview
Implement conversation list and management UI for viewing, creating, and organizing chat conversations.

## Dependencies
- Task 015: Auth
- Task 016: Socket.io client
- Task 006: cdata conversations

## Acceptance Criteria
- [ ] List user's conversations
- [ ] Create new conversation
- [ ] Select active conversation
- [ ] Update conversation title
- [ ] Archive conversations
- [ ] Responsive sidebar design

## Files to Modify/Create

### New Files
- `apps/cwebchat/src/app/chat/page.tsx` - Chat page
- `apps/cwebchat/src/app/chat/layout.tsx` - Chat layout with sidebar
- `apps/cwebchat/src/components/conversations/ConversationList.tsx`
- `apps/cwebchat/src/components/conversations/ConversationItem.tsx`
- `apps/cwebchat/src/components/conversations/NewConversationButton.tsx`
- `apps/cwebchat/src/hooks/useConversations.ts`

### Modified Files
- `apps/cwebchat/src/app/page.tsx` - Redirect to /chat

## Implementation Details

### Conversations Hook
```typescript
// apps/cwebchat/src/hooks/useConversations.ts
export function useConversations() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useSocketQuery<ConversationsResponse>(
    ['conversations'],
    'rpc',
    { method: 'data.conversation.list', params: { status: 'active' } }
  );

  const createMutation = useSocketMutation<Conversation, CreateConversationParams>(
    'rpc',
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['conversations']);
      },
    }
  );

  return {
    conversations: data?.conversations ?? [],
    isLoading,
    create: (title?: string) => createMutation.mutate({
      method: 'data.conversation.create',
      params: { title },
    }),
  };
}
```

### Chat Layout
```typescript
// apps/cwebchat/src/app/chat/layout.tsx
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      <aside className="w-64 border-r bg-gray-50">
        <ConversationSidebar />
      </aside>
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
```

### Conversation List
```typescript
// apps/cwebchat/src/components/conversations/ConversationList.tsx
export function ConversationList() {
  const { conversations, isLoading, create } = useConversations();
  const router = useRouter();

  if (isLoading) return <ConversationListSkeleton />;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4">
        <NewConversationButton onClick={() => create()} />
      </div>
      <div className="flex-1 overflow-y-auto">
        {conversations.map((conv) => (
          <ConversationItem
            key={conv._id}
            conversation={conv}
            onClick={() => router.push(`/chat/${conv._id}`)}
          />
        ))}
      </div>
    </div>
  );
}
```

### Conversation Item
```typescript
// apps/cwebchat/src/components/conversations/ConversationItem.tsx
interface ConversationItemProps {
  conversation: Conversation;
  isActive?: boolean;
  onClick: () => void;
}

export function ConversationItem({ conversation, isActive, onClick }: ConversationItemProps) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div
      className={`p-3 cursor-pointer hover:bg-gray-100 ${isActive ? 'bg-blue-50' : ''}`}
      onClick={onClick}
    >
      {isEditing ? (
        <TitleEditor conversation={conversation} onDone={() => setIsEditing(false)} />
      ) : (
        <>
          <div className="font-medium truncate">{conversation.title}</div>
          <div className="text-sm text-gray-500">
            {formatRelativeTime(conversation.updatedAt)}
          </div>
        </>
      )}
    </div>
  );
}
```

## Unit Tests
- [ ] Conversation list renders
- [ ] New conversation button creates
- [ ] Conversation click navigates
- [ ] Title edit saves
- [ ] Archive removes from list

**Coverage Target: 80%**

## E2E Tests
- [ ] User sees conversation list
- [ ] User creates new conversation
- [ ] User can rename conversation
- [ ] User can archive conversation

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cwebchat
```

## On Completion
Update `docs/progress.md`:
- Mark task 017 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
