import type { KBDocument } from "@chatmq/shared";
import { defaultRetryConfig } from "@chatmq/shared";
import { Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";

import type { IngestConfig } from "../config.js";
import { DataClient } from "../rpc/data-client.js";
import {
  DoclingClient,
  isDoclingSupported,
  getExtensionFromMime,
} from "../rpc/docling-client.js";
import { chunkText } from "../utils/chunker.js";

// Lazy-initialized Docling client
let doclingClient: DoclingClient | null = null;

function getDoclingClient(config: IngestConfig): DoclingClient {
  if (!doclingClient) {
    doclingClient = new DoclingClient({ baseUrl: config.doclingUrl });
  }
  return doclingClient;
}

/**
 * Job data for KB document ingestion
 */
export interface KBIngestionJob {
  documentId: string;
  userId: string;
}

/**
 * BullMQ job options for KB ingestion
 */
export const kbIngestionRetryOptions = {
  attempts: defaultRetryConfig.maxAttempts,
  backoff: {
    type: "exponential" as const,
    delay: defaultRetryConfig.initialDelay,
  },
  removeOnComplete: 100,
  removeOnFail: 50,
};

/**
 * Create the KB ingestion queue (producer)
 */
export function createKBIngestionQueue(redis: Redis): Queue<KBIngestionJob> {
  return new Queue<KBIngestionJob>("kb-ingestion", {
    connection: redis,
    defaultJobOptions: kbIngestionRetryOptions,
  });
}

/**
 * Create the KB ingestion worker (consumer)
 * Uses DataClient for all MongoDB operations via cserv -> cdata
 */
export function createKBIngestionWorker(
  redis: Redis,
  dataClient: DataClient,
  config: IngestConfig
): Worker<KBIngestionJob> {
  const { embeddingBatchSize, workerConcurrency } = config;

  const worker = new Worker<KBIngestionJob>(
    "kb-ingestion",
    async (job) => {
      const { documentId, userId } = job.data;

      console.warn(
        `[cingest] Processing KB ingestion job ${job.id} for document ${documentId}`
      );

      try {
        // Update status to processing via cserv -> cdata
        await dataClient.updateDocumentStatus(documentId, "processing");

        // Get the document via cserv -> cdata
        const document = await dataClient.getDocumentForProcessing(documentId);

        if (!document) {
          throw new Error(`Document ${documentId} not found`);
        }

        // Extract content based on source type
        let content: string;
        switch (document.sourceType) {
          case "text":
            content = (document.metadata._rawContent as string) || "";
            break;
          case "url":
            content = await fetchUrlContent(document.sourceUrl || "", config);
            break;
          case "file":
            content = await parseFileContent(
              document.metadata._fileData as string,
              document.metadata._fileName as string,
              document.mimeType,
              config
            );
            break;
          default:
            throw new Error(`Unknown source type: ${document.sourceType}`);
        }

        if (!content || content.trim().length === 0) {
          throw new Error("No content to process");
        }

        // Chunk the content
        const chunks = chunkText(content, {
          maxTokens: 512,
          overlap: 50,
        });

        console.warn(
          `[cingest] Document ${documentId} chunked into ${chunks.length} segments`
        );

        // Generate embeddings in batches and store chunks
        let totalTokens = 0;
        let totalChunksStored = 0;

        for (let i = 0; i < chunks.length; i += embeddingBatchSize) {
          const batch = chunks.slice(i, i + embeddingBatchSize);
          const batchTexts = batch.map((c) => c.content);

          // Call cllm for embeddings via cserv
          const embeddingResult = await dataClient.getEmbeddings(batchTexts);

          // Prepare chunks with embeddings for batch insert
          const chunksWithEmbeddings = batch.map((chunk, j) => ({
            content: chunk.content,
            embedding: embeddingResult.embeddings[j] || [],
            position: i + j,
            metadata: chunk.metadata,
          }));

          // Store chunks via cserv -> cdata
          const result = await dataClient.createChunkBatch(
            documentId,
            userId,
            chunksWithEmbeddings
          );

          totalChunksStored += result.insertedCount;
          totalTokens += embeddingResult.usage.total_tokens;

          // Log progress
          const progress = Math.min(100, Math.round(((i + batch.length) / chunks.length) * 100));
          console.warn(
            `[cingest] Document ${documentId} embedding progress: ${progress}%`
          );
        }

        // Update document status to ready via cserv -> cdata
        await dataClient.updateDocumentStatus(documentId, "ready", {
          chunkCount: totalChunksStored,
          totalTokens,
        });

        console.warn(
          `[cingest] Document ${documentId} ingestion complete: ${totalChunksStored} chunks, ${totalTokens} tokens`
        );

        return {
          chunkCount: totalChunksStored,
          totalTokens,
        };
      } catch (error) {
        console.error(
          `[cingest] Error processing document ${documentId}:`,
          error
        );

        // Update document status to failed via cserv -> cdata
        try {
          await dataClient.updateDocumentStatus(documentId, "failed", {
            errorMessage: error instanceof Error ? error.message : String(error),
          });
        } catch (statusError) {
          console.error(
            `[cingest] Failed to update document status to failed:`,
            statusError
          );
        }

        throw error;
      }
    },
    {
      connection: redis,
      concurrency: workerConcurrency,
    }
  );

  worker.on("failed", (job, error) => {
    console.error(
      `[cingest] KB ingestion job ${job?.id} failed:`,
      error.message
    );
  });

  worker.on("completed", (job, result) => {
    console.warn(
      `[cingest] KB ingestion job ${job?.id} completed:`,
      result
    );
  });

  return worker;
}

/**
 * Fetch content from a URL
 * Uses Docling for PDF and document URLs, basic fetch for text/HTML
 */
async function fetchUrlContent(url: string, config: IngestConfig): Promise<string> {
  try {
    // First, check the content type
    const headResponse = await fetch(url, { method: "HEAD" });
    const contentType = headResponse.headers.get("content-type") || "";

    // Check if this is a document type that Docling can handle
    const mimeType = contentType.split(";")[0]?.trim() || "";
    if (isDoclingSupported(mimeType)) {
      console.warn(`[cingest] Using Docling to parse URL: ${url} (${mimeType})`);
      const client = getDoclingClient(config);

      // Check if Docling is available
      const available = await client.isAvailable();
      if (!available) {
        throw new Error("Docling service is not available. Start with: docker compose --profile docling up -d");
      }

      return await client.convertFromUrl(url);
    }

    // For text content, fetch directly
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch URL: ${response.status}`);
    }

    if (contentType.includes("text/html")) {
      // Basic HTML text extraction (strip tags)
      const html = await response.text();
      return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    } else if (contentType.includes("text/plain") || contentType.includes("text/markdown")) {
      return await response.text();
    } else {
      throw new Error(`Unsupported content type: ${contentType}`);
    }
  } catch (error) {
    throw new Error(
      `Failed to fetch URL content: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Parse file content
 * Uses Docling for PDF, Word, PowerPoint, Excel, and images
 * Falls back to direct decoding for text files
 */
async function parseFileContent(
  fileData: string,
  fileName: string,
  mimeType: string | undefined,
  config: IngestConfig
): Promise<string> {
  // Text files that can be decoded directly
  const directTextMimes = [
    "text/plain",
    "text/markdown",
    "application/json",
  ];

  if (mimeType && directTextMimes.includes(mimeType)) {
    // Decode base64 file data directly
    return Buffer.from(fileData, "base64").toString("utf-8");
  }

  // Check if Docling supports this file type
  if (mimeType && isDoclingSupported(mimeType)) {
    console.warn(`[cingest] Using Docling to parse file: ${fileName} (${mimeType})`);
    const client = getDoclingClient(config);

    // Check if Docling is available
    const available = await client.isAvailable();
    if (!available) {
      throw new Error("Docling service is not available. Start with: docker compose --profile docling up -d");
    }

    // Generate filename with proper extension if needed
    const ext = getExtensionFromMime(mimeType);
    const doclingFilename = fileName.includes(".") ? fileName : `${fileName}.${ext}`;

    return await client.convertFromBase64(fileData, doclingFilename, mimeType);
  }

  // Unsupported file type
  const supportedFormats = [
    ...directTextMimes,
    "PDF (.pdf)",
    "Word (.docx)",
    "PowerPoint (.pptx)",
    "Excel (.xlsx)",
    "Images (PNG, JPEG, TIFF)",
    "HTML",
  ];

  throw new Error(
    `Unsupported file type: ${mimeType || "unknown"}. Supported formats: ${supportedFormats.join(", ")}`
  );
}
