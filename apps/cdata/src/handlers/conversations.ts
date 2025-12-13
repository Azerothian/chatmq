import type { Conversation, UserContext } from "@chatmq/shared";
import { NotFoundError, ValidationError } from "@chatmq/shared";
import { ObjectId } from "mongodb";
import type { Collection } from "mongodb";

export interface CreateConversationParams {
  title?: string;
}

export interface GetConversationParams {
  id: string;
}

export interface ListConversationsParams {
  status?: string;
  limit?: number;
  offset?: number;
}

export interface UpdateConversationParams {
  id: string;
  title?: string;
  status?: "active" | "archived";
  metadata?: Partial<Conversation["metadata"]>;
}

export interface ArchiveConversationParams {
  id: string;
}

function isAdmin(context: UserContext): boolean {
  return context.roles.includes("admin");
}

function checkOwnership(conversation: Conversation, context: UserContext): void {
  if (!isAdmin(context) && conversation.userId !== context.userId) {
    // Return 404 instead of 403 to avoid enumeration
    throw new NotFoundError("Conversation not found");
  }
}

export async function createConversation(
  params: CreateConversationParams,
  context: UserContext,
  collection: Collection<Conversation>
): Promise<Conversation> {
  const now = new Date();
  const conversation: Omit<Conversation, "_id"> = {
    userId: context.userId,
    createdAt: now,
    updatedAt: now,
    title: params.title || "New Conversation",
    metadata: {
      mcpServersUsed: [],
      totalTokens: 0,
    },
    status: "active",
  };

  const result = await collection.insertOne(conversation as Conversation);

  return {
    ...conversation,
    _id: result.insertedId.toString(),
  };
}

export async function getConversation(
  params: GetConversationParams,
  context: UserContext,
  collection: Collection<Conversation>
): Promise<Conversation> {
  if (!params.id) {
    throw new ValidationError("Conversation ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Conversation not found");
  }

  const conversation = await collection.findOne({ _id: objectId } as any);

  if (!conversation) {
    throw new NotFoundError("Conversation not found");
  }

  checkOwnership(conversation, context);

  return {
    ...conversation,
    _id: conversation._id.toString(),
  };
}

export async function listConversations(
  params: ListConversationsParams,
  context: UserContext,
  collection: Collection<Conversation>
): Promise<{ conversations: Conversation[]; total: number }> {
  const limit = Math.min(params.limit || 50, 100);
  const offset = params.offset || 0;
  const status = params.status || "active";

  // Build filter
  const filter: any = { status };

  // Non-admin users can only see their own conversations
  if (!isAdmin(context)) {
    filter.userId = context.userId;
  }

  const [conversations, total] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return {
    conversations: conversations.map((conv) => ({
      ...conv,
      _id: conv._id.toString(),
    })),
    total,
  };
}

export async function updateConversation(
  params: UpdateConversationParams,
  context: UserContext,
  collection: Collection<Conversation>
): Promise<Conversation> {
  if (!params.id) {
    throw new ValidationError("Conversation ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Conversation not found");
  }

  // Get existing conversation to check ownership
  const existing = await collection.findOne({ _id: objectId } as any);

  if (!existing) {
    throw new NotFoundError("Conversation not found");
  }

  checkOwnership(existing, context);

  // Build update object
  const update: any = {
    updatedAt: new Date(),
  };

  if (params.title !== undefined) {
    update.title = params.title;
  }

  if (params.status !== undefined) {
    update.status = params.status;
  }

  if (params.metadata) {
    // Merge metadata
    update.metadata = {
      ...existing.metadata,
      ...params.metadata,
    };
  }

  const result = await collection.findOneAndUpdate(
    { _id: objectId } as any,
    { $set: update },
    { returnDocument: "after" }
  );

  if (!result) {
    throw new NotFoundError("Conversation not found");
  }

  return {
    ...result,
    _id: result._id.toString(),
  };
}

export async function archiveConversation(
  params: ArchiveConversationParams,
  context: UserContext,
  collection: Collection<Conversation>
): Promise<{ success: boolean }> {
  if (!params.id) {
    throw new ValidationError("Conversation ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Conversation not found");
  }

  // Get existing conversation to check ownership
  const existing = await collection.findOne({ _id: objectId } as any);

  if (!existing) {
    throw new NotFoundError("Conversation not found");
  }

  checkOwnership(existing, context);

  await collection.updateOne(
    { _id: objectId } as any,
    {
      $set: {
        status: "archived",
        updatedAt: new Date(),
      },
    }
  );

  return { success: true };
}
