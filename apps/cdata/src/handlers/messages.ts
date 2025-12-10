import type { Message, UserContext, Conversation } from "@chatmq/shared";
import { NotFoundError, ValidationError } from "@chatmq/shared";
import { ObjectId } from "mongodb";
import type { Collection } from "mongodb";

export interface CreateMessageParams {
  conversationId: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tokens?: number;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }>;
  toolResults?: Array<{
    toolCallId: string;
    content: string;
    isError?: boolean;
  }>;
}

export interface GetMessageParams {
  id: string;
}

export interface ListMessagesParams {
  conversationId: string;
  limit?: number;
  before?: string;
}

function isAdmin(context: UserContext): boolean {
  return context.roles.includes("admin");
}

async function checkConversationOwnership(
  conversationId: ObjectId,
  context: UserContext,
  conversationsCollection: Collection<Conversation>
): Promise<void> {
  const conversation = await conversationsCollection.findOne({ _id: conversationId } as any);

  if (!conversation) {
    throw new NotFoundError("Conversation not found");
  }

  if (!isAdmin(context) && conversation.userId !== context.userId) {
    // Return 404 instead of 403 to avoid enumeration
    throw new NotFoundError("Conversation not found");
  }
}

export async function createMessage(
  params: CreateMessageParams,
  context: UserContext,
  messagesCollection: Collection<Message>,
  conversationsCollection: Collection<Conversation>
): Promise<Message> {
  // Validate required fields
  if (!params.conversationId) {
    throw new ValidationError("conversationId is required");
  }
  if (!params.role) {
    throw new ValidationError("role is required");
  }
  if (!params.content) {
    throw new ValidationError("content is required");
  }

  // Validate role
  const validRoles = ["user", "assistant", "system", "tool"];
  if (!validRoles.includes(params.role)) {
    throw new ValidationError(`role must be one of: ${validRoles.join(", ")}`);
  }

  // Convert conversationId to ObjectId
  let conversationObjectId: ObjectId;
  try {
    conversationObjectId = new ObjectId(params.conversationId);
  } catch {
    throw new NotFoundError("Conversation not found");
  }

  // Check conversation exists and user has access
  await checkConversationOwnership(conversationObjectId, context, conversationsCollection);

  // Create message
  const now = new Date();
  const message: Omit<Message, "_id"> = {
    conversationId: params.conversationId,
    role: params.role,
    content: params.content,
    timestamp: now,
  };

  if (params.tokens !== undefined) {
    message.tokens = params.tokens;
  }
  if (params.toolCalls) {
    message.toolCalls = params.toolCalls;
  }
  if (params.toolResults) {
    message.toolResults = params.toolResults;
  }

  const result = await messagesCollection.insertOne(message as Message);

  // Update conversation's updatedAt timestamp
  await conversationsCollection.updateOne(
    { _id: conversationObjectId } as any,
    { $set: { updatedAt: now } }
  );

  return {
    ...message,
    _id: result.insertedId.toString(),
  };
}

export async function getMessage(
  params: GetMessageParams,
  context: UserContext,
  messagesCollection: Collection<Message>,
  conversationsCollection: Collection<Conversation>
): Promise<Message> {
  if (!params.id) {
    throw new ValidationError("Message ID is required");
  }

  let objectId: ObjectId;
  try {
    objectId = new ObjectId(params.id);
  } catch {
    throw new NotFoundError("Message not found");
  }

  const message = await messagesCollection.findOne({ _id: objectId } as any);

  if (!message) {
    throw new NotFoundError("Message not found");
  }

  // Check conversation ownership
  let conversationObjectId: ObjectId;
  try {
    conversationObjectId = new ObjectId(message.conversationId);
  } catch {
    throw new NotFoundError("Message not found");
  }

  await checkConversationOwnership(conversationObjectId, context, conversationsCollection);

  return {
    ...message,
    _id: message._id.toString(),
  };
}

export async function listMessages(
  params: ListMessagesParams,
  context: UserContext,
  messagesCollection: Collection<Message>,
  conversationsCollection: Collection<Conversation>
): Promise<{ messages: Message[]; hasMore: boolean }> {
  if (!params.conversationId) {
    throw new ValidationError("conversationId is required");
  }

  // Convert conversationId to ObjectId
  let conversationObjectId: ObjectId;
  try {
    conversationObjectId = new ObjectId(params.conversationId);
  } catch {
    throw new NotFoundError("Conversation not found");
  }

  // Check conversation exists and user has access
  await checkConversationOwnership(conversationObjectId, context, conversationsCollection);

  const limit = Math.min(params.limit || 50, 100);

  // Build filter
  const filter: any = { conversationId: params.conversationId };

  // If before cursor is provided, only fetch messages before that timestamp
  if (params.before) {
    let beforeObjectId: ObjectId;
    try {
      beforeObjectId = new ObjectId(params.before);
    } catch {
      throw new ValidationError("Invalid before cursor");
    }

    const beforeMessage = await messagesCollection.findOne({ _id: beforeObjectId } as any);
    if (beforeMessage) {
      filter.timestamp = { $lt: beforeMessage.timestamp };
    }
  }

  // Fetch limit + 1 to check if there are more messages
  const messages = await messagesCollection
    .find(filter)
    .sort({ timestamp: 1 }) // Ascending order (oldest first)
    .limit(limit + 1)
    .toArray();

  const hasMore = messages.length > limit;
  const resultMessages = hasMore ? messages.slice(0, limit) : messages;

  return {
    messages: resultMessages.map((msg) => ({
      ...msg,
      _id: msg._id.toString(),
    })),
    hasMore,
  };
}
