import type { Conversation, Message } from "@chatmq/shared";
import type { Collection, Db } from "mongodb";

export interface Collections {
  conversations: Collection<Conversation>;
  messages: Collection<Message>;
}

export function getCollections(db: Db): Collections {
  return {
    conversations: db.collection<Conversation>("conversations"),
    messages: db.collection<Message>("messages"),
  };
}

export async function setupIndexes(db: Db): Promise<void> {
  const collections = getCollections(db);

  // Conversations indexes
  await collections.conversations.createIndex({ userId: 1, createdAt: -1 });
  await collections.conversations.createIndex({ userId: 1, status: 1 });

  // Messages indexes
  await collections.messages.createIndex({ conversationId: 1, timestamp: 1 });
}
