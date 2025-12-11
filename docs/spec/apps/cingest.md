# cingest

SocketCluster client - Knowledge Base document ingestion worker for processing and embedding documents.

## Core Features
- SocketCluster client (no direct MongoDB access)
- BullMQ queue and worker for document ingestion
- Document chunking with sentence boundary preservation
- Embedding generation via cllm through cserv
- All MongoDB operations routed via RPC to cdata
- **Docling integration** for PDF, Word, PowerPoint, Excel, and image parsing

## Architecture

```
User -> cserv -> cdata (document.ingest)
                   |
                   └── RPC to cingest (ingest.queue.add)
                         |
                         ▼
                   cingest (BullMQ queue + worker)
                         |
                         ├── Docling (document parsing)
                         ├── cserv -> cdata (internal RPC for MongoDB)
                         └── cserv -> cllm (embeddings.create)
```

## Functions Registered on Server

### Queue Management
- `ingest.queue.add` - Add document to ingestion queue (internal, called by cdata)

## Processing Flow

1. **Document Creation** (cdata)
   - User calls `data.kb.document.ingest` via cserv
   - cdata creates document record with `status: 'pending'`
   - cdata calls `ingest.queue.add` to queue the job

2. **Queue Job Added** (cingest)
   - BullMQ adds job with documentId and userId
   - Returns job ID to cdata

3. **Worker Processing** (cingest)
   - Worker picks up job from queue
   - Calls `data.kb.internal.document.updateStatus` to set `status: 'processing'`
   - Calls `data.kb.internal.document.get` to retrieve document with content
   - Extracts content based on source type (text/url/file)
   - **For PDF/Word/etc**: Sends to Docling service for parsing to Markdown
   - Chunks content into ~512 token segments with 50 token overlap
   - Generates embeddings via `embeddings.create` (cllm)
   - Stores chunks via `data.kb.internal.chunk.createBatch` (cdata)
   - Updates document status to `ready` or `failed`

## RPC Dependencies

### Calls to cdata (via cserv)
| Function | Purpose |
|----------|---------|
| `data.kb.internal.document.get` | Get document with raw content |
| `data.kb.internal.document.updateStatus` | Update processing status |
| `data.kb.internal.chunk.createBatch` | Store chunks with embeddings |

### Calls to cllm (via cserv)
| Function | Purpose |
|----------|---------|
| `embeddings.create` | Generate embeddings for text chunks |

### Calls to Docling (direct HTTP)
| Endpoint | Purpose |
|----------|---------|
| `POST /v1/convert/source` | Convert documents to Markdown |
| `GET /health` | Check service availability |

## Document Chunking Strategy

- Target chunk size: ~512 tokens (estimated as characters / 4)
- Overlap: 50 tokens between consecutive chunks
- Sentence boundary preservation within 200 character range
- Falls back to word boundaries if no sentence boundary found
- Section-aware chunking for Markdown documents

## Supported Source Types

### text
Direct text content provided in the ingest request.

### url
Fetches content from URL:
- **PDF, DOCX, PPTX**: Parsed via Docling (if available)
- HTML: Strips tags and extracts text
- Plain text/Markdown: Returns as-is

### file
Base64-encoded file content:

**Direct parsing (no Docling required):**
- `text/plain`
- `text/markdown`
- `application/json`

**Docling-powered parsing:**
- `application/pdf` - PDF documents
- `application/vnd.openxmlformats-officedocument.wordprocessingml.document` - Word (.docx)
- `application/vnd.openxmlformats-officedocument.presentationml.presentation` - PowerPoint (.pptx)
- `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` - Excel (.xlsx)
- `application/msword` - Word (.doc legacy)
- `image/png`, `image/jpeg`, `image/tiff`, `image/bmp` - Images (OCR)
- `text/html` - HTML documents

## Docling Integration

[Docling](https://github.com/docling-project/docling) is IBM's open-source document parsing library that provides advanced PDF understanding, table extraction, and OCR capabilities.

### Starting Docling Service

```bash
# Start with Docling profile
docker compose --profile docling up -d

# Or run standalone
docker run -p 5001:5001 quay.io/docling-project/docling-serve
```

### Docling Features Used
- PDF text extraction with layout preservation
- Table structure recognition
- Multi-column document handling
- Image-based document OCR
- Markdown output format

### Fallback Behavior
If Docling is not available:
- Text files process normally
- PDF/Word files return error with instructions to start Docling
- Error message: "Docling service is not available. Start with: docker compose --profile docling up -d"

## Queue Configuration

```typescript
{
  attempts: 3,           // Max retry attempts
  backoff: {
    type: "exponential",
    delay: 1000          // 1 second initial delay
  },
  removeOnComplete: 100, // Keep last 100 completed jobs
  removeOnFail: 50       // Keep last 50 failed jobs
}
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `CSERV_HOST` | cserv hostname | `localhost` |
| `CSERV_PORT` | cserv port | `8000` |
| `REDIS_URI` | Redis connection for BullMQ | `redis://localhost:6379` |
| `EMBEDDING_BATCH_SIZE` | Texts per embedding API call | `10` |
| `WORKER_CONCURRENCY` | Parallel job processing | `2` |
| `DOCLING_URL` | Docling service URL | `http://localhost:5001` |

## Docker Setup

```bash
# Basic setup (text files only)
docker compose up -d

# With Docling (PDF, Word, etc.)
docker compose --profile docling up -d

# With vector search + Docling
docker compose --profile vector-search --profile docling up -d
```

## Error Handling

- Failed jobs retry with exponential backoff
- Document status updated to `failed` with error message
- Separate try-catch for status update to prevent masking original error
- Worker events logged for debugging (`failed`, `completed`)
- Docling timeout: 120 seconds for large documents

## Scaling

- Multiple cingest instances can run concurrently
- BullMQ distributes jobs across workers
- Each instance processes `WORKER_CONCURRENCY` jobs in parallel
- No direct database access eliminates connection pool contention
- Docling can be scaled separately if document parsing is a bottleneck
