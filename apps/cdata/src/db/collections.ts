import type { Conversation, Message, KBDocument, KBChunk } from "@chatmq/shared";
import type { Collection, Db } from "mongodb";

export interface Collections {
  conversations: Collection<Conversation>;
  messages: Collection<Message>;
  kbDocuments: Collection<KBDocument>;
  kbChunks: Collection<KBChunk>;
}

export function getCollections(db: Db): Collections {
  return {
    conversations: db.collection<Conversation>("conversations"),
    messages: db.collection<Message>("messages"),
    kbDocuments: db.collection<KBDocument>("kb_documents"),
    kbChunks: db.collection<KBChunk>("kb_chunks"),
  };
}

export async function setupIndexes(db: Db): Promise<void> {
  const collections = getCollections(db);

  // Conversations indexes
  await collections.conversations.createIndex({ userId: 1, createdAt: -1 });
  await collections.conversations.createIndex({ userId: 1, status: 1 });

  // Messages indexes
  await collections.messages.createIndex({ conversationId: 1, timestamp: 1 });

  // KB Documents indexes
  await collections.kbDocuments.createIndex({ userId: 1, createdAt: -1 });
  await collections.kbDocuments.createIndex({ userId: 1, status: 1 });

  // KB Chunks indexes
  await collections.kbChunks.createIndex({ documentId: 1, position: 1 });
  await collections.kbChunks.createIndex({ userId: 1 });
}
