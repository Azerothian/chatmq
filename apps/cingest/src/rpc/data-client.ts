import type { AGClientSocket } from "socketcluster-client";
import type {
  KBDocument,
  KBDocumentStatus,
  KBChunkMetadata,
  EmbeddingResponse,
} from "@chatmq/shared";

/**
 * Client for making RPC calls to cdata and cllm via cserv
 */
export class DataClient {
  constructor(private socket: AGClientSocket) {}

  /**
   * Get document for processing (includes raw content)
   * Calls cdata via cserv
   */
  async getDocumentForProcessing(documentId: string): Promise<KBDocument> {
    const result = await this.socket.invoke("data.kb.internal.document.get", {
      documentId,
    });
    return result as KBDocument;
  }

  /**
   * Update document status
   * Calls cdata via cserv
   */
  async updateDocumentStatus(
    documentId: string,
    status: KBDocumentStatus,
    updates?: {
      errorMessage?: string;
      chunkCount?: number;
      totalTokens?: number;
    }
  ): Promise<void> {
    await this.socket.invoke("data.kb.internal.document.updateStatus", {
      documentId,
      status,
      ...updates,
    });
  }

  /**
   * Create a batch of chunks with embeddings
   * Calls cdata via cserv
   */
  async createChunkBatch(
    documentId: string,
    userId: string,
    chunks: Array<{
      content: string;
      embedding: number[];
      position: number;
      metadata: KBChunkMetadata;
    }>
  ): Promise<{ insertedCount: number }> {
    const result = await this.socket.invoke("data.kb.internal.chunk.createBatch", {
      documentId,
      userId,
      chunks,
    });
    return result as { insertedCount: number };
  }

  /**
   * Get embeddings from cllm
   * Calls cllm via cserv
   */
  async getEmbeddings(texts: string[]): Promise<EmbeddingResponse> {
    const result = await this.socket.invoke("embeddings.create", {
      input: texts,
    });
    return result as EmbeddingResponse;
  }
}
