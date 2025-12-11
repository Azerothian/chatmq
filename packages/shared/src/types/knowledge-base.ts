// Knowledge Base types for document storage and RAG search

/**
 * Source type for ingested documents
 */
export type KBSourceType = "text" | "url" | "file";

/**
 * Processing status for documents
 */
export type KBDocumentStatus = "pending" | "processing" | "ready" | "failed";

/**
 * Knowledge Base Document - stores metadata about ingested documents
 */
export interface KBDocument {
  _id: string;
  userId: string;
  title: string;
  sourceType: KBSourceType;
  sourceUrl?: string;
  mimeType?: string;
  status: KBDocumentStatus;
  errorMessage?: string;
  metadata: Record<string, unknown>;
  chunkCount: number;
  totalTokens: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Chunk metadata for additional context
 */
export interface KBChunkMetadata {
  pageNumber?: number;
  sectionTitle?: string;
  [key: string]: unknown;
}

/**
 * Knowledge Base Chunk - processed text segments with embeddings
 */
export interface KBChunk {
  _id: string;
  documentId: string;
  userId: string; // Denormalized for efficient queries
  content: string; // Text content (~512 tokens)
  embedding: number[]; // Vector from embedding model
  position: number; // Order within document
  metadata: KBChunkMetadata;
  createdAt: Date;
}

// ============================================================================
// Request/Response types for KB operations
// ============================================================================

/**
 * Document ingestion request
 */
export interface KBIngestRequest {
  title: string;
  sourceType: KBSourceType;
  content?: string; // For text type
  sourceUrl?: string; // For url type
  fileData?: string; // Base64 encoded file data for file type
  fileName?: string; // Original filename for file type
  mimeType?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Document ingestion response
 */
export interface KBIngestResponse {
  documentId: string;
  status: KBDocumentStatus;
  message: string;
}

/**
 * Document list request
 */
export interface KBDocumentListRequest {
  limit?: number;
  offset?: number;
  status?: KBDocumentStatus;
}

/**
 * Document list response
 */
export interface KBDocumentListResponse {
  documents: KBDocument[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Document status response
 */
export interface KBDocumentStatusResponse {
  documentId: string;
  status: KBDocumentStatus;
  errorMessage?: string;
  chunkCount: number;
  totalTokens: number;
}

// ============================================================================
// Search types
// ============================================================================

/**
 * Search result with score
 */
export interface KBSearchResult {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  content: string;
  score: number;
  metadata: KBChunkMetadata;
}

/**
 * Search request
 */
export interface KBSearchRequest {
  query: string;
  limit?: number; // Default 10
  documentIds?: string[]; // Optional filter by specific documents
}

/**
 * Search response
 */
export interface KBSearchResponse {
  results: KBSearchResult[];
  query: string;
  searchType: "hybrid" | "vector" | "text";
  totalResults: number;
}

// ============================================================================
// Embedding types (for cllm integration)
// ============================================================================

/**
 * Embedding request to cllm
 */
export interface EmbeddingRequest {
  input: string | string[];
  model?: string;
}

/**
 * Embedding response from cllm
 */
export interface EmbeddingResponse {
  embeddings: number[][];
  model: string;
  dimensions: number;
  usage: {
    prompt_tokens: number;
    total_tokens: number;
  };
}
