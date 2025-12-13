import type { AGClientSocket } from "socketcluster-client";
import type {
  KBDocument,
  KBDocumentStatus,
  KBChunkMetadata,
  EmbeddingResponse,
  RPCResponse,
} from "@chatmq/shared";

/**
 * Helper to make RPC calls through cserv's RPC proxy
 */
async function rpcCall<T>(
  socket: AGClientSocket,
  method: string,
  params: unknown
): Promise<T> {
  const response = (await socket.invoke("rpc", { method, params })) as RPCResponse<T>;

  if (!response.success) {
    const error = new Error(response.error?.message || `RPC call failed: ${method}`);
    (error as Error & { code?: string }).code = response.error?.code;
    throw error;
  }

  return response.data as T;
}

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
    return rpcCall<KBDocument>(this.socket, "data.kb.internal.document.get", {
      documentId,
    });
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
    await rpcCall<void>(this.socket, "data.kb.internal.document.updateStatus", {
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
    return rpcCall<{ insertedCount: number }>(
      this.socket,
      "data.kb.internal.chunk.createBatch",
      {
        documentId,
        userId,
        chunks,
      }
    );
  }

  /**
   * Get embeddings from cllm
   * Calls cllm via cserv
   */
  async getEmbeddings(texts: string[]): Promise<EmbeddingResponse> {
    return rpcCall<EmbeddingResponse>(this.socket, "embeddings.create", {
      input: texts,
    });
  }
}
