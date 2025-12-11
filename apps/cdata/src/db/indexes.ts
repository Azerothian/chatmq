import type { Db, IndexSpecification, CreateIndexesOptions, Document } from "mongodb";

export interface IndexDefinition {
  key: IndexSpecification;
  name: string;
  options?: CreateIndexesOptions;
}

export interface IndexDefinitions {
  conversations: IndexDefinition[];
  messages: IndexDefinition[];
  kbDocuments: IndexDefinition[];
  kbChunks: IndexDefinition[];
}

/**
 * Index definitions for all collections
 */
export const indexes: IndexDefinitions = {
  conversations: [
    {
      key: { userId: 1, createdAt: -1 },
      name: "idx_user_created",
    },
    {
      key: { userId: 1, status: 1 },
      name: "idx_user_status",
    },
    {
      key: { updatedAt: -1 },
      name: "idx_updated",
    },
  ],
  messages: [
    {
      key: { conversationId: 1, timestamp: 1 },
      name: "idx_conv_time",
    },
    {
      key: { conversationId: 1 },
      name: "idx_conversation",
    },
  ],
  kbDocuments: [
    {
      key: { userId: 1, createdAt: -1 },
      name: "idx_kb_user_created",
    },
    {
      key: { userId: 1, status: 1 },
      name: "idx_kb_user_status",
    },
    {
      key: { updatedAt: -1 },
      name: "idx_kb_updated",
    },
  ],
  kbChunks: [
    {
      key: { documentId: 1, position: 1 },
      name: "idx_kb_doc_position",
    },
    {
      key: { userId: 1 },
      name: "idx_kb_chunk_user",
    },
    {
      key: { documentId: 1 },
      name: "idx_kb_chunk_doc",
    },
  ],
};

/**
 * Ensure all indexes exist for all collections
 * This is idempotent - safe to run multiple times
 */
export async function ensureIndexes(db: Db): Promise<void> {
  // eslint-disable-next-line no-console
  console.log("[mongodb] Ensuring indexes...");

  // Create conversations indexes
  const conversationsCollection = db.collection("conversations");
  for (const index of indexes.conversations) {
    try {
      await conversationsCollection.createIndex(index.key, {
        name: index.name,
        ...index.options,
      });
      // eslint-disable-next-line no-console
      console.log(`[mongodb] Created index: conversations.${index.name}`);
    } catch (error: unknown) {
      // Index already exists or other error
      const mongoError = error as { code?: number };
      if (mongoError.code === 85) {
        // IndexOptionsConflict - index exists with different options
        // eslint-disable-next-line no-console
        console.warn(
          `[mongodb] Index exists with different options: conversations.${index.name}`
        );
      } else if (mongoError.code !== 48) {
        // 48 = IndexAlreadyExists
        throw error;
      }
    }
  }

  // Create messages indexes
  const messagesCollection = db.collection("messages");
  for (const index of indexes.messages) {
    try {
      await messagesCollection.createIndex(index.key, {
        name: index.name,
        ...index.options,
      });
      // eslint-disable-next-line no-console
      console.log(`[mongodb] Created index: messages.${index.name}`);
    } catch (error: unknown) {
      // Index already exists or other error
      const mongoError = error as { code?: number };
      if (mongoError.code === 85) {
        // IndexOptionsConflict - index exists with different options
        // eslint-disable-next-line no-console
        console.warn(
          `[mongodb] Index exists with different options: messages.${index.name}`
        );
      } else if (mongoError.code !== 48) {
        // 48 = IndexAlreadyExists
        throw error;
      }
    }
  }

  // Create KB documents indexes
  const kbDocumentsCollection = db.collection("kb_documents");
  for (const index of indexes.kbDocuments) {
    try {
      await kbDocumentsCollection.createIndex(index.key, {
        name: index.name,
        ...index.options,
      });
      // eslint-disable-next-line no-console
      console.log(`[mongodb] Created index: kb_documents.${index.name}`);
    } catch (error: unknown) {
      const mongoError = error as { code?: number };
      if (mongoError.code === 85) {
        // eslint-disable-next-line no-console
        console.warn(
          `[mongodb] Index exists with different options: kb_documents.${index.name}`
        );
      } else if (mongoError.code !== 48) {
        throw error;
      }
    }
  }

  // Create KB chunks indexes
  const kbChunksCollection = db.collection("kb_chunks");
  for (const index of indexes.kbChunks) {
    try {
      await kbChunksCollection.createIndex(index.key, {
        name: index.name,
        ...index.options,
      });
      // eslint-disable-next-line no-console
      console.log(`[mongodb] Created index: kb_chunks.${index.name}`);
    } catch (error: unknown) {
      const mongoError = error as { code?: number };
      if (mongoError.code === 85) {
        // eslint-disable-next-line no-console
        console.warn(
          `[mongodb] Index exists with different options: kb_chunks.${index.name}`
        );
      } else if (mongoError.code !== 48) {
        throw error;
      }
    }
  }

  // eslint-disable-next-line no-console
  console.log("[mongodb] All indexes ensured");
}

/**
 * Get list of existing indexes for a collection
 */
export async function listIndexes(
  db: Db,
  collectionName: string
): Promise<Document[]> {
  const collection = db.collection(collectionName);
  const indexes = await collection.listIndexes().toArray();
  return indexes;
}
