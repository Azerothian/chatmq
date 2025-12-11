import type {
  KBChunk,
  KBDocument,
  KBSearchRequest,
  KBSearchResponse,
  KBSearchResult,
  EmbeddingResponse,
  UserContext,
} from "@chatmq/shared";
import { ValidationError } from "@chatmq/shared";
import { ObjectId } from "mongodb";
import type { Collection, Document } from "mongodb";
import type { AGClientSocket } from "socketcluster-client";

import { reciprocalRankFusion, type RankedResult } from "../utils/rrf.js";

function isAdmin(context: UserContext): boolean {
  return context.roles.includes("admin");
}

/**
 * Internal chunk result with score
 */
interface ChunkResult extends RankedResult {
  id: string;
  chunkId: string;
  documentId: string;
  content: string;
  score: number;
  metadata: Record<string, unknown>;
}

/**
 * Vector search using MongoDB $vectorSearch aggregation
 */
export async function vectorSearch(
  queryEmbedding: number[],
  userId: string,
  isAdminUser: boolean,
  limit: number,
  documentsCollection: Collection<KBDocument>,
  chunksCollection: Collection<KBChunk>,
  documentIds?: string[]
): Promise<ChunkResult[]> {
  // Build filter
  const filter: Document = {};
  if (!isAdminUser) {
    filter.userId = userId;
  }
  if (documentIds && documentIds.length > 0) {
    filter.documentId = { $in: documentIds };
  }

  const pipeline: Document[] = [
    {
      $vectorSearch: {
        index: "vector_index",
        path: "embedding",
        queryVector: queryEmbedding,
        numCandidates: limit * 10, // Fetch more candidates for better results
        limit: limit,
        filter: Object.keys(filter).length > 0 ? filter : undefined,
      },
    },
    {
      $project: {
        _id: 1,
        documentId: 1,
        content: 1,
        metadata: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ];

  try {
    const results = await chunksCollection.aggregate(pipeline).toArray();

    return results.map((doc) => ({
      id: doc._id.toString(),
      chunkId: doc._id.toString(),
      documentId: doc.documentId,
      content: doc.content,
      score: doc.score || 0,
      metadata: doc.metadata || {},
    }));
  } catch (error) {
    // Vector search index may not exist yet
    console.warn("[cdata] Vector search failed, index may not exist:", error);
    return [];
  }
}

/**
 * Text search using MongoDB $search aggregation
 */
export async function textSearch(
  query: string,
  userId: string,
  isAdminUser: boolean,
  limit: number,
  documentsCollection: Collection<KBDocument>,
  chunksCollection: Collection<KBChunk>,
  documentIds?: string[]
): Promise<ChunkResult[]> {
  // Build match filter for user/document filtering
  const matchFilter: Document = {};
  if (!isAdminUser) {
    matchFilter.userId = userId;
  }
  if (documentIds && documentIds.length > 0) {
    matchFilter.documentId = { $in: documentIds };
  }

  const pipeline: Document[] = [
    {
      $search: {
        index: "text_search_index",
        text: {
          query: query,
          path: "content",
          fuzzy: { maxEdits: 1 },
        },
      },
    },
  ];

  // Add match filter if needed
  if (Object.keys(matchFilter).length > 0) {
    pipeline.push({ $match: matchFilter });
  }

  pipeline.push(
    {
      $project: {
        _id: 1,
        documentId: 1,
        content: 1,
        metadata: 1,
        score: { $meta: "searchScore" },
      },
    },
    { $limit: limit }
  );

  try {
    const results = await chunksCollection.aggregate(pipeline).toArray();

    return results.map((doc) => ({
      id: doc._id.toString(),
      chunkId: doc._id.toString(),
      documentId: doc.documentId,
      content: doc.content,
      score: doc.score || 0,
      metadata: doc.metadata || {},
    }));
  } catch (error) {
    // Text search index may not exist yet
    console.warn("[cdata] Text search failed, index may not exist:", error);
    return [];
  }
}

/**
 * Fallback text search using basic regex (when Atlas Search is not available)
 */
async function fallbackTextSearch(
  query: string,
  userId: string,
  isAdminUser: boolean,
  limit: number,
  chunksCollection: Collection<KBChunk>,
  documentIds?: string[]
): Promise<ChunkResult[]> {
  const filter: Document = {};
  if (!isAdminUser) {
    filter.userId = userId;
  }
  if (documentIds && documentIds.length > 0) {
    filter.documentId = { $in: documentIds };
  }

  // Simple case-insensitive regex search
  const searchTerms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (searchTerms.length > 0) {
    filter.$or = searchTerms.map((term) => ({
      content: { $regex: term, $options: "i" },
    }));
  }

  const results = await chunksCollection
    .find(filter)
    .limit(limit)
    .toArray();

  // Score by how many terms match
  return results.map((doc, index) => {
    const content = doc.content.toLowerCase();
    const matchCount = searchTerms.filter((term) =>
      content.includes(term)
    ).length;
    const score = matchCount / searchTerms.length;

    return {
      id: doc._id.toString(),
      chunkId: doc._id.toString(),
      documentId: doc.documentId,
      content: doc.content,
      score: score * (1 - index * 0.01), // Slight penalty for order
      metadata: doc.metadata || {},
    };
  });
}

/**
 * Get document titles for search results
 */
async function enrichWithDocumentTitles(
  results: ChunkResult[],
  documentsCollection: Collection<KBDocument>
): Promise<KBSearchResult[]> {
  // Get unique document IDs
  const docIds = [...new Set(results.map((r) => r.documentId))];

  // Fetch document titles
  const docs = await documentsCollection
    .find({
      _id: { $in: docIds.map((id) => new ObjectId(id)) } as any,
    })
    .project({ _id: 1, title: 1 })
    .toArray();

  const titleMap = new Map(
    docs.map((d) => [d._id.toString(), d.title])
  );

  return results.map((r) => ({
    chunkId: r.chunkId,
    documentId: r.documentId,
    documentTitle: titleMap.get(r.documentId) || "Unknown Document",
    content: r.content,
    score: r.score,
    metadata: r.metadata,
  }));
}

/**
 * Request embeddings from cllm via cserv
 */
async function requestEmbeddings(
  socket: AGClientSocket,
  text: string
): Promise<number[]> {
  try {
    const result = (await socket.invoke("embeddings.create", {
      input: text,
    })) as EmbeddingResponse;
    return result.embeddings[0] || [];
  } catch (error) {
    console.error("[cdata] Failed to get embeddings for search:", error);
    throw error;
  }
}

/**
 * Hybrid search combining vector and text search with RRF
 */
export async function hybridSearch(
  params: KBSearchRequest,
  context: UserContext,
  socket: AGClientSocket,
  documentsCollection: Collection<KBDocument>,
  chunksCollection: Collection<KBChunk>
): Promise<KBSearchResponse> {
  if (!params.query || params.query.trim().length === 0) {
    throw new ValidationError("Search query is required");
  }

  const limit = Math.min(params.limit || 10, 50);
  const isAdminUser = isAdmin(context);

  // Get query embedding
  let queryEmbedding: number[];
  try {
    queryEmbedding = await requestEmbeddings(socket, params.query);
  } catch {
    // Fall back to text-only search if embeddings fail
    console.warn("[cdata] Embeddings failed, falling back to text-only search");
    const textResults = await fallbackTextSearch(
      params.query,
      context.userId,
      isAdminUser,
      limit,
      chunksCollection,
      params.documentIds
    );
    const enrichedResults = await enrichWithDocumentTitles(
      textResults,
      documentsCollection
    );
    return {
      results: enrichedResults,
      query: params.query,
      searchType: "text",
      totalResults: enrichedResults.length,
    };
  }

  // Execute both searches in parallel
  const [vectorResults, textResults] = await Promise.all([
    vectorSearch(
      queryEmbedding,
      context.userId,
      isAdminUser,
      limit * 2,
      documentsCollection,
      chunksCollection,
      params.documentIds
    ),
    textSearch(
      params.query,
      context.userId,
      isAdminUser,
      limit * 2,
      documentsCollection,
      chunksCollection,
      params.documentIds
    ).catch(() =>
      // Fall back to basic regex search if Atlas Search fails
      fallbackTextSearch(
        params.query,
        context.userId,
        isAdminUser,
        limit * 2,
        chunksCollection,
        params.documentIds
      )
    ),
  ]);

  // Combine with RRF
  const combinedResults = reciprocalRankFusion(
    [vectorResults, textResults],
    limit
  );

  // Enrich with document titles
  const enrichedResults = await enrichWithDocumentTitles(
    combinedResults,
    documentsCollection
  );

  return {
    results: enrichedResults,
    query: params.query,
    searchType: "hybrid",
    totalResults: enrichedResults.length,
  };
}

/**
 * Pure vector search
 */
export async function pureVectorSearch(
  params: KBSearchRequest,
  context: UserContext,
  socket: AGClientSocket,
  documentsCollection: Collection<KBDocument>,
  chunksCollection: Collection<KBChunk>
): Promise<KBSearchResponse> {
  if (!params.query || params.query.trim().length === 0) {
    throw new ValidationError("Search query is required");
  }

  const limit = Math.min(params.limit || 10, 50);
  const isAdminUser = isAdmin(context);

  // Get query embedding
  const queryEmbedding = await requestEmbeddings(socket, params.query);

  // Execute vector search
  const vectorResults = await vectorSearch(
    queryEmbedding,
    context.userId,
    isAdminUser,
    limit,
    documentsCollection,
    chunksCollection,
    params.documentIds
  );

  // Enrich with document titles
  const enrichedResults = await enrichWithDocumentTitles(
    vectorResults,
    documentsCollection
  );

  return {
    results: enrichedResults,
    query: params.query,
    searchType: "vector",
    totalResults: enrichedResults.length,
  };
}

/**
 * Pure text search
 */
export async function pureTextSearch(
  params: KBSearchRequest,
  context: UserContext,
  documentsCollection: Collection<KBDocument>,
  chunksCollection: Collection<KBChunk>
): Promise<KBSearchResponse> {
  if (!params.query || params.query.trim().length === 0) {
    throw new ValidationError("Search query is required");
  }

  const limit = Math.min(params.limit || 10, 50);
  const isAdminUser = isAdmin(context);

  // Try Atlas Search first, fall back to regex
  let textResults: ChunkResult[];
  try {
    textResults = await textSearch(
      params.query,
      context.userId,
      isAdminUser,
      limit,
      documentsCollection,
      chunksCollection,
      params.documentIds
    );
  } catch {
    textResults = await fallbackTextSearch(
      params.query,
      context.userId,
      isAdminUser,
      limit,
      chunksCollection,
      params.documentIds
    );
  }

  // Enrich with document titles
  const enrichedResults = await enrichWithDocumentTitles(
    textResults,
    documentsCollection
  );

  return {
    results: enrichedResults,
    query: params.query,
    searchType: "text",
    totalResults: enrichedResults.length,
  };
}
