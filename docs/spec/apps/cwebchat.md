# cwebchat

SocketCluster client - NextJS web chat interface.

## Core Features
- SocketCluster client
- NextJS framework
- Socket.io for browser real-time communication
- TanStack Query for all backend data fetching and caching
- All data operations via cdata through cserv RPC
- Keycloak authentication (OpenID Connect)

## Data Fetching Architecture
All backend communication uses TanStack Query with Socket.io transport.

### TanStack Query + Socket.io
- All RPC calls wrapped in TanStack Query hooks
- Socket.io as the transport layer (not HTTP)
- Automatic caching, deduplication, and background refetching
- Optimistic updates for better UX

### Query Configuration
```typescript
// Custom query function using Socket.io
const socketQueryFn = async ({ queryKey }) => {
  const [endpoint, ...params] = queryKey;
  return socket.emitWithAck(endpoint, ...params);
};

// Example usage
const { data, isLoading } = useQuery({
  queryKey: ['data.conversation.list', userId],
  queryFn: socketQueryFn,
});
```

### Mutation Configuration
```typescript
const { mutate } = useMutation({
  mutationFn: (data) => socket.emitWithAck('data.conversation.create', data),
  onSuccess: () => queryClient.invalidateQueries(['data.conversation.list']),
});
```

### Real-Time Updates
- Socket.io subscriptions trigger query invalidation
- Streaming responses handled via Socket.io events
- TanStack Query manages cache consistency

## Chat Functionality
- Web chat client that calls on cllm via cserv
- Response should stream data and show tokens per second
- Can manage multiple conversations
- Should show message queue count

## MCP Integration
- Can see the list of available MCP servers
- Can choose to have MCP servers included with the message sent
- Display available tools from selected MCP servers

## Authentication Flow (Keycloak)
- Redirect to Keycloak for login (OpenID Connect)
- Receive authorization code on callback
- Exchange code for JWT tokens (access + refresh)
- Store tokens in secure session
- Include JWT in all RPC calls to cserv
- Automatic token refresh before expiry
- Logout clears session and redirects to Keycloak logout

## Real-Time Display
- Streaming token display as responses arrive
- Tokens per second counter
- Queue position indicator when waiting
- Live graph of metrics data from cllm

## Workflow Integration
- Display current workflow state for conversation (if assigned)
- Show LLM recommendations based on workflow state
- Escalation indicators for negative sentiment detection

## cdata Integration

All data operations go through cserv to cdata. No direct database access.

### Conversation Operations
- `data.conversation.create` - Start new conversation
- `data.conversation.get` - Load conversation
- `data.conversation.list` - List user's conversations
- `data.conversation.update` - Update title/metadata
- `data.conversation.archive` - Archive old conversations

### Message Operations
- `data.message.create` - Save new message
- `data.message.list` - Load conversation history

### User Operations
- `data.user.get` - Load user preferences
- `data.user.update` - Save user preferences
