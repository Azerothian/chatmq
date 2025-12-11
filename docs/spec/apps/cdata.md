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
- **MongoDB**: Conversations, messages, and Knowledge Base (document-oriented, flexible schema)
- **Postgres**: User data, RBAC configurations (relational, transactional)

---

## Knowledge Base Feature

Intelligent Knowledge Base Search with RAG (Retrieval-Augmented Generation) capabilities for document storage, processing, and semantic search.

### Architecture

```
Document Ingestion:
  User -> cserv -> cdata (store doc) -> cserv -> cingest (queue + worker) -> cserv -> cllm (embeddings) -> cserv -> cdata (store chunks)

Search:
  User -> cserv -> cdata -> cllm (query embedding) -> MongoDB (vector + text search) -> RRF merge -> results
```

**Note**: Document ingestion is handled by the separate `cingest` service. See [cingest.md](./cingest.md) for details.

### Knowledge Base Functions

#### Document Management
- `data.kb.document.ingest` - Ingest new document (text/URL/file)
- `data.kb.document.get` - Get document by ID
- `data.kb.document.list` - List user's documents
- `data.kb.document.delete` - Delete document and all chunks
- `data.kb.document.status` - Get processing status

#### Search
- `data.kb.search` - Hybrid search (vector + text) with RRF
- `data.kb.search.vector` - Pure vector similarity search
- `data.kb.search.text` - Pure text/keyword search

### KB Data Models

#### KBDocument (MongoDB: kb_documents)
```typescript
interface KBDocument {
  _id: ObjectId;
  userId: string;
  title: string;
  sourceType: 'text' | 'url' | 'file';
  sourceUrl?: string;
  mimeType?: string;
  status: 'pending' | 'processing' | 'ready' | 'failed';
  errorMessage?: string;
  metadata: Record<string, unknown>;
  chunkCount: number;
  totalTokens: number;
  createdAt: Date;
  updatedAt: Date;
}
```

#### KBChunk (MongoDB: kb_chunks)
```typescript
interface KBChunk {
  _id: ObjectId;
  documentId: string;
  userId: string;           // Denormalized for efficient queries
  content: string;          // Text content (~512 tokens)
  embedding: number[];      // Vector from embedding model
  position: number;         // Order within document
  metadata: {
    pageNumber?: number;
    sectionTitle?: string;
    chunkIndex?: number;
  };
  createdAt: Date;
}
```

### Document Processing

#### Supported Source Types
- **text**: Raw text content
- **url**: Fetch and extract content from URL
- **file**: Base64-encoded file (text formats supported, PDF/Word via Docling planned)

#### Chunking Strategy
- Target chunk size: ~512 tokens
- Overlap: 50 tokens between chunks
- Sentence boundary preservation
- Section metadata extraction (Markdown headings)

#### Processing Flow
1. Document record created with `status: 'pending'` (cdata)
2. Job sent to cingest via `ingest.queue.add` RPC
3. cingest worker extracts/parses content
4. Text chunked with overlap (cingest)
5. Embeddings generated via `cllm` (`embeddings.create`)
6. Chunks stored via `data.kb.internal.chunk.createBatch` RPC (cdata)
7. Document status updated to `ready` or `failed` via RPC (cdata)

See [cingest.md](./cingest.md) for detailed ingestion flow.

### Search Implementation

#### Hybrid Search with RRF
Combines vector similarity and keyword search using Reciprocal Rank Fusion:

```
RRF_score = Σ(1 / (60 + rank))
```

1. Query text embedded via `cllm`
2. Vector search ($vectorSearch) and text search ($search) run in parallel
3. Results merged with RRF algorithm
4. Top results enriched with document metadata

#### MongoDB Indexes Required

**Standard Indexes** (always created):
- `kb_documents`: `{ userId: 1, createdAt: -1 }`, `{ userId: 1, status: 1 }`
- `kb_chunks`: `{ documentId: 1, position: 1 }`, `{ userId: 1 }`

**Search Indexes** (require mongot):
```javascript
// Vector Search Index
{
  name: "vector_index",
  type: "vectorSearch",
  definition: {
    fields: [{
      type: "vector",
      path: "embedding",
      numDimensions: 1536,  // Configurable per embedding model
      similarity: "cosine"
    }]
  }
}

// Text Search Index
{
  name: "text_search_index",
  type: "search",
  definition: {
    mappings: {
      dynamic: false,
      fields: {
        content: { type: "string", analyzer: "lucene.standard" }
      }
    }
  }
}
```

### Internal Functions (for cingest)

These functions are called by the cingest service via cserv for document processing:

| Function | Purpose |
|----------|---------|
| `data.kb.internal.document.get` | Get document with raw content for processing |
| `data.kb.internal.document.updateStatus` | Update document status during processing |
| `data.kb.internal.chunk.createBatch` | Store multiple chunks with embeddings in batch |

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/chatmq` |
| `POSTGRES_URI` | PostgreSQL connection string | `postgresql://localhost:5432/chatmq` |
| `EMBEDDING_MODEL` | Model for embedding generation (cllm) | Provider default |
| `EMBEDDING_DIMENSIONS` | Vector dimensions for index | `1536` |

### Docker Setup

Basic setup (no vector search):
```bash
docker compose up -d
```

With vector search (MongoDB 8.2 + mongot):
```bash
docker compose --profile vector-search up -d
```

### Fallback Behavior

When mongot/Atlas Search indexes are not available:
- **Vector search**: Returns empty results
- **Text search**: Falls back to regex-based search
- **Hybrid search**: Uses available search method(s)
