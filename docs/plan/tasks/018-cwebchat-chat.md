# Task 018: cwebchat Chat Interface

## Overview
Implement the main chat interface with message display, input, and streaming response support.

## Dependencies
- Task 016: Socket.io client
- Task 017: Conversation UI
- Task 012: cllm streaming

## Acceptance Criteria
- [ ] Display conversation messages
- [ ] Send new messages
- [ ] Stream responses in real-time
- [ ] Show tokens per second
- [ ] Display tool calls and results
- [ ] Message input with send button
- [ ] Loading states

## Files to Modify/Create

### New Files
- `apps/cwebchat/src/app/chat/[id]/page.tsx` - Conversation page
- `apps/cwebchat/src/components/chat/MessageList.tsx`
- `apps/cwebchat/src/components/chat/Message.tsx`
- `apps/cwebchat/src/components/chat/MessageInput.tsx`
- `apps/cwebchat/src/components/chat/StreamingMessage.tsx`
- `apps/cwebchat/src/components/chat/ToolCallDisplay.tsx`
- `apps/cwebchat/src/hooks/useChat.ts`
- `apps/cwebchat/src/hooks/useMessages.ts`

## Implementation Details

### Messages Hook
```typescript
// apps/cwebchat/src/hooks/useMessages.ts
export function useMessages(conversationId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useSocketQuery<MessagesResponse>(
    ['messages', conversationId],
    'rpc',
    { method: 'data.message.list', params: { conversationId } }
  );

  const addMessage = useSocketMutation<Message, AddMessageParams>('rpc', {
    onMutate: async (newMessage) => {
      // Optimistic update
      await queryClient.cancelQueries(['messages', conversationId]);
      const previous = queryClient.getQueryData(['messages', conversationId]);
      queryClient.setQueryData(['messages', conversationId], (old: MessagesResponse) => ({
        ...old,
        messages: [...old.messages, { ...newMessage, _id: 'temp' }],
      }));
      return { previous };
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(['messages', conversationId], context?.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries(['messages', conversationId]);
    },
  });

  return {
    messages: data?.messages ?? [],
    isLoading,
    addMessage: addMessage.mutate,
  };
}
```

### Chat Hook with Streaming
```typescript
// apps/cwebchat/src/hooks/useChat.ts
export function useChat(conversationId: string) {
  const { socket } = useSocket();
  const { addMessage } = useMessages(conversationId);
  const [streamingMessage, setStreamingMessage] = useState<string>('');
  const [tokensPerSecond, setTokensPerSecond] = useState<number>(0);
  const [isStreaming, setIsStreaming] = useState(false);

  const sendMessage = useCallback(async (content: string) => {
    // Add user message
    addMessage({
      method: 'data.message.create',
      params: { conversationId, role: 'user', content },
    });

    // Start streaming
    setIsStreaming(true);
    setStreamingMessage('');

    const requestId = crypto.randomUUID();
    const channel = `stream:${requestId}`;

    socket?.on(channel, (event: StreamEvent) => {
      switch (event.type) {
        case 'token':
          setStreamingMessage((prev) => prev + event.data.content);
          break;
        case 'complete':
          setTokensPerSecond(event.data.tokensPerSecond);
          setIsStreaming(false);
          // Save assistant message
          addMessage({
            method: 'data.message.create',
            params: {
              conversationId,
              role: 'assistant',
              content: streamingMessage,
              tokens: event.data.response.usage.completion_tokens,
            },
          });
          break;
        case 'error':
          setIsStreaming(false);
          // Handle error
          break;
      }
    });

    // Send chat request
    await socket?.emitWithAck('rpc', {
      method: 'chat.completions',
      params: { conversationId, message: content, requestId, stream: true },
    });
  }, [socket, conversationId, addMessage]);

  return {
    sendMessage,
    streamingMessage,
    tokensPerSecond,
    isStreaming,
  };
}
```

### Message Component
```typescript
// apps/cwebchat/src/components/chat/Message.tsx
interface MessageProps {
  message: Message;
}

export function Message({ message }: MessageProps) {
  return (
    <div className={`message ${message.role}`}>
      <div className="message-avatar">
        {message.role === 'user' ? <UserIcon /> : <BotIcon />}
      </div>
      <div className="message-content">
        <Markdown>{message.content}</Markdown>
        {message.toolCalls && (
          <ToolCallDisplay toolCalls={message.toolCalls} />
        )}
      </div>
    </div>
  );
}
```

### Message Input
```typescript
// apps/cwebchat/src/components/chat/MessageInput.tsx
export function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [content, setContent] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (content.trim() && !disabled) {
      onSend(content);
      setContent('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="message-input">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Type a message..."
        disabled={disabled}
      />
      <button type="submit" disabled={disabled || !content.trim()}>
        Send
      </button>
    </form>
  );
}
```

## Unit Tests
- [ ] Messages load for conversation
- [ ] User message added optimistically
- [ ] Streaming tokens displayed
- [ ] Tokens per second shown
- [ ] Tool calls rendered

**Coverage Target: 80%**

## E2E Tests
- [ ] User can send message
- [ ] Response streams in real-time
- [ ] Tool calls displayed correctly
- [ ] Message history persists

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cwebchat
```

## On Completion
Update `docs/progress.md`:
- Mark task 018 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
