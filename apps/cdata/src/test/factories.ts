import type { UserContext, Conversation, Message, User } from "@chatmq/shared";
import { ObjectId } from "mongodb";

// User Context Factories
export function mockUserContext(overrides?: Partial<UserContext>): UserContext {
  return {
    userId: "test-user-id",
    email: "test@example.com",
    roles: ["user"],
    ...overrides,
  };
}

export function mockAdminContext(overrides?: Partial<UserContext>): UserContext {
  return mockUserContext({
    userId: "admin-user-id",
    email: "admin@example.com",
    roles: ["admin"],
    ...overrides,
  });
}

export function mockAnonymousContext(): UserContext {
  return {
    userId: "anonymous",
    roles: [],
  };
}

// Conversation Factories
export function mockConversation(overrides?: Partial<Conversation>): Conversation {
  return {
    _id: new ObjectId().toString(),
    userId: "test-user-id",
    title: "Test Conversation",
    status: "active",
    metadata: {
      mcpServersUsed: [],
      totalTokens: 0,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// Message Factories
export function mockMessage(overrides?: Partial<Message>): Message {
  return {
    _id: new ObjectId().toString(),
    conversationId: new ObjectId().toString(),
    role: "user",
    content: "Test message",
    timestamp: new Date(),
    ...overrides,
  };
}

export function mockAssistantMessage(overrides?: Partial<Message>): Message {
  return mockMessage({
    role: "assistant",
    content: "Test assistant response",
    ...overrides,
  });
}

export function mockSystemMessage(overrides?: Partial<Message>): Message {
  return mockMessage({
    role: "system",
    content: "Test system message",
    ...overrides,
  });
}

export function mockToolMessage(overrides?: Partial<Message>): Message {
  return mockMessage({
    role: "tool",
    content: "Tool execution result",
    toolCalls: [
      {
        id: "call_1",
        name: "test_tool",
        arguments: { param: "value" },
      },
    ],
    toolResults: [
      {
        toolCallId: "call_1",
        content: "Tool result",
        isError: false,
      },
    ],
    ...overrides,
  });
}

// User Factories
export function mockUser(overrides?: Partial<User>): User {
  return {
    id: "test-user-id",
    email: "test@example.com",
    preferences: {
      defaultMcpServers: [],
      theme: "light",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}
