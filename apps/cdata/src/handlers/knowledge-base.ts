import type {
  KBDocument,
  KBChunk,
  KBChunkMetadata,
  KBDocumentStatus,
  KBIngestRequest,
  KBIngestResponse,
  KBDocumentListRequest,
  KBDocumentListResponse,
  KBDocumentStatusResponse,
  UserContext,
} from "@chatmq/shared";
import { NotFoundError, ValidationError } from "@chatmq/shared";
import { ObjectId } from "mongodb";
import type { Collection } from "mongodb";

function isAdmin(context: UserContext): boolean {
  return context.roles.includes("admin");
}

function checkOwnership(document: KBDocument, context: UserContext): void {
  if (!isAdmin(context) && document.userId !== context.userId) {
    // Return 404 instead of 403 to avoid enumeration
    throw new NotFoundError("Document not found");
  }
}

export interface GetDocumentParams {
  id: string;
}

export interface DeleteDocumentParams {
  id: string;
}

export interface DocumentStatusParams {
  id: string;
}

/**
 * Ingest a new document into the knowledge base
 * Creates a document record with 'pending' status for background processing
 */
export async function ingestDocument(
  params: KBIngestRequest,
  context: UserContext,
  documentsCollection: Collection<KBDocument>
): Promise<KBIngestResponse> {
  // Validate input
  if (!params.title) {
    throw new ValidationError("Document title is required");
  }

  if (!params.sourceType) {
    throw new ValidationError("Source type is required");
  }

  // Validate based on source type
  if (params.sourceType === "text" && !params.content) {
    throw new ValidationError("Content is required for text source type");
  }

  if (params.sourceType === "url" && !params.sourceUrl) {
    throw new ValidationError("Source URL is required for url source type");
  }

  if (params.sourceType === "file" && !params.fileData) {
    throw new ValidationError("File data is required for file source type");
  }

  const now = new Date();
  const document: Omit<KBDocument, "_id"> = {
    userId: context.userId,
    title: params.title,
    sourceType: params.sourceType,
    sourceUrl: params.sourceUrl,
    mimeType: params.mimeType,
    status: "pending",
    metadata: params.metadata || {},
    chunkCount: 0,
    totalTokens: 0,
    createdAt: now,
    updatedAt: now,
  };

  // Store additional data for processing in metadata
  if (params.sourceType === "text" && params.content) {
    document.metadata._rawContent = params.content;
  }
  if (params.sourceType === "file" && params.fileData) {
    document.metadata._fileData = params.fileData;
    document.metadata._fileName = params.fileName;
  }

  const result = await documentsCollection.insertOne(document as KBDocument);
  const documentId = result.insertedId.toString();

  return {
    documentId,
    status: "pending",
    message: "Document queued for processing",
  };
}

/**
 * Get a document by ID
 */
export async function getDocument(
  params: GetDocumentParams,
  context: UserContext,
  documentsCollection: Collection<KBDocument>
): Promise<KBDocument> {
  if (!params.id) {
    throw new ValidationError("Document ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Document not found");
  }

  const document = await documentsCollection.findOne({ _id: objectId } as any);

  if (!document) {
    throw new NotFoundError("Document not found");
  }

  checkOwnership(document, context);

  // Don't return internal processing data
  const result = { ...document };
  if (result.metadata) {
    delete result.metadata._rawContent;
    delete result.metadata._fileData;
    delete result.metadata._fileName;
  }

  return {
    ...result,
    _id: document._id.toString(),
  };
}

/**
 * List documents for the current user
 */
export async function listDocuments(
  params: KBDocumentListRequest,
  context: UserContext,
  documentsCollection: Collection<KBDocument>
): Promise<KBDocumentListResponse> {
  const limit = Math.min(params.limit || 50, 100);
  const offset = params.offset || 0;

  // Build filter
  const filter: any = {};

  // Non-admin users can only see their own documents
  if (!isAdmin(context)) {
    filter.userId = context.userId;
  }

  // Optional status filter
  if (params.status) {
    filter.status = params.status;
  }

  const [documents, total] = await Promise.all([
    documentsCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray(),
    documentsCollection.countDocuments(filter),
  ]);

  return {
    documents: documents.map((doc) => {
      // Don't return internal processing data
      const result = { ...doc };
      if (result.metadata) {
        delete result.metadata._rawContent;
        delete result.metadata._fileData;
        delete result.metadata._fileName;
      }
      return {
        ...result,
        _id: doc._id.toString(),
      };
    }),
    total,
    limit,
    offset,
  };
}

/**
 * Delete a document and all its chunks
 */
export async function deleteDocument(
  params: DeleteDocumentParams,
  context: UserContext,
  documentsCollection: Collection<KBDocument>,
  chunksCollection: Collection<KBChunk>
): Promise<{ success: boolean; chunksDeleted: number }> {
  if (!params.id) {
    throw new ValidationError("Document ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Document not found");
  }

  // Get existing document to check ownership
  const existing = await documentsCollection.findOne({ _id: objectId } as any);

  if (!existing) {
    throw new NotFoundError("Document not found");
  }

  checkOwnership(existing, context);

  // Delete all chunks associated with this document
  const chunksResult = await chunksCollection.deleteMany({
    documentId: params.id,
  });

  // Delete the document
  await documentsCollection.deleteOne({ _id: objectId } as any);

  return {
    success: true,
    chunksDeleted: chunksResult.deletedCount,
  };
}

/**
 * Get the processing status of a document
 */
export async function getDocumentStatus(
  params: DocumentStatusParams,
  context: UserContext,
  documentsCollection: Collection<KBDocument>
): Promise<KBDocumentStatusResponse> {
  if (!params.id) {
    throw new ValidationError("Document ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Document not found");
  }

  const document = await documentsCollection.findOne(
    { _id: objectId } as any,
    { projection: { status: 1, errorMessage: 1, chunkCount: 1, totalTokens: 1, userId: 1 } }
  );

  if (!document) {
    throw new NotFoundError("Document not found");
  }

  // Check ownership - use partial document for check
  if (!isAdmin(context) && document.userId !== context.userId) {
    throw new NotFoundError("Document not found");
  }

  return {
    documentId: params.id,
    status: document.status,
    errorMessage: document.errorMessage,
    chunkCount: document.chunkCount,
    totalTokens: document.totalTokens,
  };
}

/**
 * Update document status (internal use for processing worker)
 */
export async function updateDocumentStatus(
  documentId: string,
  status: KBDocumentStatus,
  updates: {
    errorMessage?: string;
    chunkCount?: number;
    totalTokens?: number;
  },
  documentsCollection: Collection<KBDocument>
): Promise<void> {
  let objectId: ObjectId;
  try {
    objectId = new ObjectId(documentId);
  } catch {
    throw new NotFoundError("Document not found");
  }

  const updateData: any = {
    status,
    updatedAt: new Date(),
  };

  if (updates.errorMessage !== undefined) {
    updateData.errorMessage = updates.errorMessage;
  }
  if (updates.chunkCount !== undefined) {
    updateData.chunkCount = updates.chunkCount;
  }
  if (updates.totalTokens !== undefined) {
    updateData.totalTokens = updates.totalTokens;
  }

  // Clear internal processing data when status changes to ready or failed
  if (status === "ready" || status === "failed") {
    updateData["metadata._rawContent"] = null;
    updateData["metadata._fileData"] = null;
    updateData["metadata._fileName"] = null;
  }

  await documentsCollection.updateOne(
    { _id: objectId } as any,
    {
      $set: updateData,
      $unset:
        status === "ready" || status === "failed"
          ? {
              "metadata._rawContent": "",
              "metadata._fileData": "",
              "metadata._fileName": "",
            }
          : {},
    }
  );
}

// ============================================================================
// INTERNAL HANDLERS FOR CINGEST
// These are called by the cingest service via cserv RPC
// ============================================================================

export interface InternalGetDocumentParams {
  documentId: string;
}

export interface InternalUpdateStatusParams {
  documentId: string;
  status: KBDocumentStatus;
  errorMessage?: string;
  chunkCount?: number;
  totalTokens?: number;
}

export interface InternalChunkCreateBatchParams {
  documentId: string;
  userId: string;
  chunks: Array<{
    content: string;
    embedding: number[];
    position: number;
    metadata: KBChunkMetadata;
  }>;
}

/**
 * Get document for processing (includes raw content)
 * INTERNAL USE ONLY - for cingest worker
 */
export async function getDocumentForProcessing(
  params: InternalGetDocumentParams,
  documentsCollection: Collection<KBDocument>
): Promise<KBDocument> {
  if (!params.documentId) {
    throw new ValidationError("Document ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.documentId);
  } catch {
    throw new NotFoundError("Document not found");
  }

  const document = await documentsCollection.findOne({ _id: objectId } as any);

  if (!document) {
    throw new NotFoundError("Document not found");
  }

  return {
    ...document,
    _id: document._id.toString(),
  };
}

/**
 * Update document status (internal)
 * INTERNAL USE ONLY - for cingest worker
 */
export async function updateDocumentStatusInternal(
  params: InternalUpdateStatusParams,
  documentsCollection: Collection<KBDocument>
): Promise<{ success: boolean }> {
  await updateDocumentStatus(
    params.documentId,
    params.status,
    {
      errorMessage: params.errorMessage,
      chunkCount: params.chunkCount,
      totalTokens: params.totalTokens,
    },
    documentsCollection
  );

  return { success: true };
}

/**
 * Create a batch of chunks (internal)
 * INTERNAL USE ONLY - for cingest worker
 */
export async function createChunkBatch(
  params: InternalChunkCreateBatchParams,
  chunksCollection: Collection<KBChunk>
): Promise<{ insertedCount: number }> {
  if (!params.documentId) {
    throw new ValidationError("Document ID is required");
  }

  if (!params.userId) {
    throw new ValidationError("User ID is required");
  }

  if (!params.chunks || params.chunks.length === 0) {
    return { insertedCount: 0 };
  }

  const now = new Date();
  const chunksToInsert: Omit<KBChunk, "_id">[] = params.chunks.map((chunk) => ({
    documentId: params.documentId,
    userId: params.userId,
    content: chunk.content,
    embedding: chunk.embedding,
    position: chunk.position,
    metadata: chunk.metadata,
    createdAt: now,
  }));

  const result = await chunksCollection.insertMany(chunksToInsert as KBChunk[]);
  return { insertedCount: result.insertedCount };
}
