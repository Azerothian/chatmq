// Test data factories for unit tests

import type { User, Conversation, Message, ToolCall, ToolResult } from './types/index.js';

let userIdCounter = 1;
let conversationIdCounter = 1;
let messageIdCounter = 1;
let toolCallIdCounter = 1;

export function createTestUser(overrides?: Partial<User>): User {
  const id = overrides?.id ?? `user-${userIdCounter++}`;
  const now = new Date();

  return {
    id,
    email: `user-${id}@test.com`,
    preferences: {
      defaultMcpServers: ['test-server'],
      theme: 'light',
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function createTestConversation(overrides?: Partial<Conversation>): Conversation {
  const id = overrides?._id ?? `conv-${conversationIdCounter++}`;
  const now = new Date();

  return {
    _id: id,
    userId: 'user-1',
    createdAt: now,
    updatedAt: now,
    title: 'Test Conversation',
    metadata: {
      mcpServersUsed: [],
      totalTokens: 0,
    },
    status: 'active',
    ...overrides,
  };
}

export function createTestMessage(overrides?: Partial<Message>): Message {
  const id = overrides?._id ?? `msg-${messageIdCounter++}`;
  const now = new Date();

  return {
    _id: id,
    conversationId: 'conv-1',
    role: 'user',
    content: 'Test message',
    timestamp: now,
    tokens: 10,
    ...overrides,
  };
}

export function createTestToolCall(overrides?: Partial<ToolCall>): ToolCall {
  const id = overrides?.id ?? `tool-${toolCallIdCounter++}`;

  return {
    id,
    name: 'test_tool',
    arguments: {},
    ...overrides,
  };
}

export function createTestToolResult(overrides?: Partial<ToolResult>): ToolResult {
  return {
    toolCallId: 'tool-1',
    content: 'Test result',
    isError: false,
    ...overrides,
  };
}

// Reset counters for testing isolation
export function resetFactoryCounters(): void {
  userIdCounter = 1;
  conversationIdCounter = 1;
  messageIdCounter = 1;
  toolCallIdCounter = 1;
}
