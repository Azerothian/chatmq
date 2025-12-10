import type { Message, Conversation, UserContext } from "@chatmq/shared";
import { NotFoundError, ValidationError } from "@chatmq/shared";
import { ObjectId } from "mongodb";
import type { Collection } from "mongodb";
import { describe, it, expect, beforeEach, vi } from "vitest";

import {
  createMessage,
  getMessage,
  listMessages,
  type CreateMessageParams,
  type GetMessageParams,
  type ListMessagesParams,
} from "./messages.js";

describe("Message Handlers", () => {
  let messagesCollection: Collection<Message>;
  let conversationsCollection: Collection<Conversation>;
  let userContext: UserContext;
  let adminContext: UserContext;

  beforeEach(() => {
    // Mock collections
    messagesCollection = {
      insertOne: vi.fn(),
      findOne: vi.fn(),
      find: vi.fn(),
    } as any;

    conversationsCollection = {
      findOne: vi.fn(),
      updateOne: vi.fn(),
    } as any;

    // Mock contexts
    userContext = {
      userId: "user123",
      roles: ["user"],
    };

    adminContext = {
      userId: "admin123",
      roles: ["admin"],
    };
  });

  describe("createMessage", () => {
    it("should create a message successfully", async () => {
      const conversationId = new ObjectId().toString();
      const params: CreateMessageParams = {
        conversationId,
        role: "user",
        content: "Hello, world!",
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "insertOne").mockResolvedValue({
        insertedId: new ObjectId(),
        acknowledged: true,
      } as any);
      vi.spyOn(conversationsCollection, "updateOne").mockResolvedValue({} as any);

      const result = await createMessage(params, userContext, messagesCollection, conversationsCollection);

      expect(result).toBeDefined();
      expect(result.conversationId).toBe(conversationId);
      expect(result.role).toBe("user");
      expect(result.content).toBe("Hello, world!");
      expect(result._id).toBeDefined();
      expect(result.timestamp).toBeInstanceOf(Date);
      expect(messagesCollection.insertOne).toHaveBeenCalled();
      expect(conversationsCollection.updateOne).toHaveBeenCalled();
    });

    it("should create a message with optional fields", async () => {
      const conversationId = new ObjectId().toString();
      const params: CreateMessageParams = {
        conversationId,
        role: "assistant",
        content: "I can help with that",
        tokens: 150,
        toolCalls: [
          {
            id: "call_1",
            name: "get_weather",
            arguments: { city: "London" },
          },
        ],
        toolResults: [
          {
            toolCallId: "call_1",
            content: "Sunny, 22C",
            isError: false,
          },
        ],
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "insertOne").mockResolvedValue({
        insertedId: new ObjectId(),
        acknowledged: true,
      } as any);
      vi.spyOn(conversationsCollection, "updateOne").mockResolvedValue({} as any);

      const result = await createMessage(params, userContext, messagesCollection, conversationsCollection);

      expect(result.tokens).toBe(150);
      expect(result.toolCalls).toHaveLength(1);
      expect(result.toolResults).toHaveLength(1);
      expect(result.toolCalls?.[0]?.name).toBe("get_weather");
    });

    it("should validate conversationId is required", async () => {
      const params = {
        role: "user",
        content: "Hello",
      } as CreateMessageParams;

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("conversationId is required");
    });

    it("should validate role is required", async () => {
      const params = {
        conversationId: new ObjectId().toString(),
        content: "Hello",
      } as CreateMessageParams;

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("role is required");
    });

    it("should validate content is required", async () => {
      const params = {
        conversationId: new ObjectId().toString(),
        role: "user",
      } as CreateMessageParams;

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("content is required");
    });

    it("should validate role is valid", async () => {
      const params = {
        conversationId: new ObjectId().toString(),
        role: "invalid" as any,
        content: "Hello",
      };

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("role must be one of:");
    });

    it("should throw NotFoundError for invalid conversationId format", async () => {
      const params: CreateMessageParams = {
        conversationId: "invalid-id",
        role: "user",
        content: "Hello",
      };

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should throw NotFoundError when conversation does not exist", async () => {
      const params: CreateMessageParams = {
        conversationId: new ObjectId().toString(),
        role: "user",
        content: "Hello",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(null);

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("Conversation not found");
    });

    it("should throw NotFoundError when user does not own conversation", async () => {
      const conversationId = new ObjectId().toString();
      const params: CreateMessageParams = {
        conversationId,
        role: "user",
        content: "Hello",
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "other-user",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
      await expect(
        createMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("Conversation not found");
    });

    it("should allow admin to create message in any conversation", async () => {
      const conversationId = new ObjectId().toString();
      const params: CreateMessageParams = {
        conversationId,
        role: "user",
        content: "Hello",
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "other-user",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "insertOne").mockResolvedValue({
        insertedId: new ObjectId(),
        acknowledged: true,
      } as any);
      vi.spyOn(conversationsCollection, "updateOne").mockResolvedValue({} as any);

      const result = await createMessage(params, adminContext, messagesCollection, conversationsCollection);

      expect(result).toBeDefined();
      expect(result._id).toBeDefined();
    });
  });

  describe("getMessage", () => {
    it("should get a message successfully", async () => {
      const messageId = new ObjectId();
      const conversationId = new ObjectId().toString();
      const params: GetMessageParams = {
        id: messageId.toString(),
      };

      const message = {
        _id: messageId,
        conversationId,
        role: "user",
        content: "Hello",
        timestamp: new Date(),
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      vi.spyOn(messagesCollection, "findOne").mockResolvedValue(message as any);
      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      const result = await getMessage(params, userContext, messagesCollection, conversationsCollection);

      expect(result).toBeDefined();
      expect(result._id).toBe(messageId.toString());
      expect(result.content).toBe("Hello");
    });

    it("should validate message ID is required", async () => {
      const params = {} as GetMessageParams;

      await expect(
        getMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        getMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("Message ID is required");
    });

    it("should throw NotFoundError for invalid message ID format", async () => {
      const params: GetMessageParams = {
        id: "invalid-id",
      };

      await expect(
        getMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should throw NotFoundError when message does not exist", async () => {
      const params: GetMessageParams = {
        id: new ObjectId().toString(),
      };

      vi.spyOn(messagesCollection, "findOne").mockResolvedValue(null);

      await expect(
        getMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should throw NotFoundError when user does not own conversation", async () => {
      const messageId = new ObjectId();
      const conversationId = new ObjectId().toString();
      const params: GetMessageParams = {
        id: messageId.toString(),
      };

      const message = {
        _id: messageId,
        conversationId,
        role: "user",
        content: "Hello",
        timestamp: new Date(),
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "other-user",
        status: "active",
      };

      vi.spyOn(messagesCollection, "findOne").mockResolvedValue(message as any);
      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      await expect(
        getMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should allow admin to get any message", async () => {
      const messageId = new ObjectId();
      const conversationId = new ObjectId().toString();
      const params: GetMessageParams = {
        id: messageId.toString(),
      };

      const message = {
        _id: messageId,
        conversationId,
        role: "user",
        content: "Hello",
        timestamp: new Date(),
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "other-user",
        status: "active",
      };

      vi.spyOn(messagesCollection, "findOne").mockResolvedValue(message as any);
      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      const result = await getMessage(params, adminContext, messagesCollection, conversationsCollection);

      expect(result).toBeDefined();
      expect(result._id).toBe(messageId.toString());
    });

    it("should throw NotFoundError when message has invalid conversationId format", async () => {
      const messageId = new ObjectId();
      const params: GetMessageParams = {
        id: messageId.toString(),
      };

      const message = {
        _id: messageId,
        conversationId: "invalid-conversation-id",
        role: "user",
        content: "Hello",
        timestamp: new Date(),
      };

      vi.spyOn(messagesCollection, "findOne").mockResolvedValue(message as any);

      await expect(
        getMessage(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("listMessages", () => {
    it("should list messages successfully", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      const messages = [
        {
          _id: new ObjectId(),
          conversationId,
          role: "user",
          content: "Message 1",
          timestamp: new Date("2024-01-01"),
        },
        {
          _id: new ObjectId(),
          conversationId,
          role: "assistant",
          content: "Message 2",
          timestamp: new Date("2024-01-02"),
        },
      ];

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "find").mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue(messages),
      } as any);

      const result = await listMessages(params, userContext, messagesCollection, conversationsCollection);

      expect(result.messages).toHaveLength(2);
      expect(result.hasMore).toBe(false);
      expect(result.messages[0]?.content).toBe("Message 1");
    });

    it("should respect limit parameter", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
        limit: 10,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      const findMock = vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue([]),
      });
      vi.spyOn(messagesCollection, "find").mockImplementation(findMock);

      await listMessages(params, userContext, messagesCollection, conversationsCollection);

      const limitSpy = findMock.mock.results[0]?.value?.limit;
      expect(limitSpy).toHaveBeenCalledWith(11); // limit + 1 to check hasMore
    });

    it("should cap limit at 100", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
        limit: 200,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      const findMock = vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue([]),
      });
      vi.spyOn(messagesCollection, "find").mockImplementation(findMock);

      await listMessages(params, userContext, messagesCollection, conversationsCollection);

      const limitSpy = findMock.mock.results[0]?.value?.limit;
      expect(limitSpy).toHaveBeenCalledWith(101); // 100 + 1
    });

    it("should handle pagination with before cursor", async () => {
      const conversationId = new ObjectId().toString();
      const beforeId = new ObjectId();
      const params: ListMessagesParams = {
        conversationId,
        before: beforeId.toString(),
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      const beforeMessage = {
        _id: beforeId,
        conversationId,
        timestamp: new Date("2024-01-05"),
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "findOne").mockResolvedValue(beforeMessage as any);

      const findMock = vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue([]),
      });
      vi.spyOn(messagesCollection, "find").mockImplementation(findMock);

      await listMessages(params, userContext, messagesCollection, conversationsCollection);

      expect(findMock).toHaveBeenCalledWith(
        expect.objectContaining({
          timestamp: { $lt: beforeMessage.timestamp },
        })
      );
    });

    it("should indicate hasMore when more messages exist", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
        limit: 2,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      // Return 3 messages when limit is 2 (we fetch limit + 1)
      const messages = [
        {
          _id: new ObjectId(),
          conversationId,
          role: "user",
          content: "Message 1",
          timestamp: new Date("2024-01-01"),
        },
        {
          _id: new ObjectId(),
          conversationId,
          role: "assistant",
          content: "Message 2",
          timestamp: new Date("2024-01-02"),
        },
        {
          _id: new ObjectId(),
          conversationId,
          role: "user",
          content: "Message 3",
          timestamp: new Date("2024-01-03"),
        },
      ];

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "find").mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue(messages),
      } as any);

      const result = await listMessages(params, userContext, messagesCollection, conversationsCollection);

      expect(result.messages).toHaveLength(2);
      expect(result.hasMore).toBe(true);
    });

    it("should validate conversationId is required", async () => {
      const params = {} as ListMessagesParams;

      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("conversationId is required");
    });

    it("should throw NotFoundError for invalid conversationId format", async () => {
      const params: ListMessagesParams = {
        conversationId: "invalid-id",
      };

      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should throw NotFoundError when conversation does not exist", async () => {
      const params: ListMessagesParams = {
        conversationId: new ObjectId().toString(),
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(null);

      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should throw NotFoundError when user does not own conversation", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "other-user",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(NotFoundError);
    });

    it("should allow admin to list messages from any conversation", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "other-user",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "find").mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue([]),
      } as any);

      const result = await listMessages(params, adminContext, messagesCollection, conversationsCollection);

      expect(result).toBeDefined();
      expect(result.messages).toBeDefined();
    });

    it("should throw ValidationError for invalid before cursor format", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
        before: "invalid-cursor",
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);

      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow(ValidationError);
      await expect(
        listMessages(params, userContext, messagesCollection, conversationsCollection)
      ).rejects.toThrow("Invalid before cursor");
    });

    it("should handle messages with tool calls and results", async () => {
      const conversationId = new ObjectId().toString();
      const params: ListMessagesParams = {
        conversationId,
      };

      const conversation = {
        _id: new ObjectId(conversationId),
        userId: "user123",
        status: "active",
      };

      const messages = [
        {
          _id: new ObjectId(),
          conversationId,
          role: "assistant",
          content: "Using tools",
          timestamp: new Date("2024-01-01"),
          toolCalls: [
            {
              id: "call_1",
              name: "get_weather",
              arguments: { city: "London" },
            },
          ],
          toolResults: [
            {
              toolCallId: "call_1",
              content: "Sunny, 22C",
              isError: false,
            },
          ],
        },
      ];

      vi.spyOn(conversationsCollection, "findOne").mockResolvedValue(conversation as any);
      vi.spyOn(messagesCollection, "find").mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue(messages),
      } as any);

      const result = await listMessages(params, userContext, messagesCollection, conversationsCollection);

      expect(result.messages).toHaveLength(1);
      expect(result.messages[0]?.toolCalls).toBeDefined();
      expect(result.messages[0]?.toolResults).toBeDefined();
      expect(result.messages[0]?.toolCalls?.[0]?.name).toBe("get_weather");
    });
  });
});
