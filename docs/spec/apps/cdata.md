# cdata

SocketCluster client - centralized data layer for all applications.

## Core Features
- SocketCluster client
- Registers all CRUD commands on cserv
- All data requests passed via RPC through SocketCluster
- JWT token authentication on every request
- Postgres and MongoDB backend

## Authentication
User context is received from cserv with every request (cserv validates RBAC before routing).

### User Context Flow
- cserv validates JWT and checks RBAC permissions
- If allowed, cserv forwards request with user context to cdata
- cdata receives pre-validated user context
- cdata performs additional data-level authorization (e.g., ownership checks)

### Authorization Checks
- Verify user owns the data being accessed (for user role)
- Admin role bypasses ownership checks
- Custom permission validation for specialized operations

## Functions to Register on Server

### Conversations
- `data.conversation.create` - Create new conversation
- `data.conversation.get` - Get conversation by ID
- `data.conversation.list` - List conversations for user
- `data.conversation.update` - Update conversation metadata
- `data.conversation.archive` - Archive conversation

### Messages
- `data.message.create` - Add message to conversation
- `data.message.list` - List messages in conversation
- `data.message.get` - Get single message by ID

### Users (Postgres)
- `data.user.get` - Get user profile
- `data.user.update` - Update user preferences

## RBAC Requirements
- Read own data: basic authenticated role
- Read all data: admin role
- Write operations: authenticated role (own data only)
- Delete/archive: owner or admin role

## Data Models

### Conversation (MongoDB)
```typescript
interface Conversation {
  _id: ObjectId;
  userId: string;              // Keycloak user ID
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

### Message (MongoDB)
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
```

### User (Postgres)
```typescript
interface User {
  id: string;                  // Keycloak user ID
  email: string;
  preferences: {
    defaultMcpServers: string[];
    theme: 'light' | 'dark';
  };
  createdAt: Date;
  updatedAt: Date;
}
```

## Database Strategy
- **MongoDB**: Conversations and messages (document-oriented, flexible schema)
- **Postgres**: User data, RBAC configurations (relational, transactional)
