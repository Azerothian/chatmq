// Shared test utilities and mock factories

import type {
  UserContext,
  Conversation,
  Message,
  User,
  ToolCall,
  ToolResult,
} from "../types/index.js";

// ============================================================================
// User Context Factories
// ============================================================================

/**
 * Create a mock user context for testing
 */
export function createMockUserContext(
  overrides?: Partial<UserContext>
): UserContext {
  return {
    userId: "test-user-id",
    email: "test@example.com",
    roles: ["user"],
    permissions: ["authenticated"],
    ...overrides,
  };
}

/**
 * Create a mock admin context for testing
 */
export function createMockAdminContext(
  overrides?: Partial<UserContext>
): UserContext {
  return createMockUserContext({
    userId: "admin-user-id",
    email: "admin@example.com",
    roles: ["admin"],
    permissions: ["authenticated", "admin"],
    ...overrides,
  });
}

/**
 * Create a mock anonymous context for testing
 */
export function createMockAnonymousContext(): UserContext {
  return {
    userId: "anonymous",
    roles: [],
    anonymous: true,
  };
}

// ============================================================================
// Entity Factories
// ============================================================================

let entityIdCounter = 0;

/**
 * Reset the entity ID counter (call in beforeEach)
 */
export function resetMockCounters(): void {
  entityIdCounter = 0;
}

/**
 * Generate a unique mock ID
 */
export function generateMockId(prefix = "mock"): string {
  return `${prefix}-${++entityIdCounter}`;
}

/**
 * Create a mock conversation for testing
 */
export function createMockConversation(
  overrides?: Partial<Conversation>
): Conversation {
  const id = generateMockId("conv");
  return {
    _id: id,
    userId: "test-user-id",
    title: `Test Conversation ${entityIdCounter}`,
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

/**
 * Create a mock message for testing
 */
export function createMockMessage(overrides?: Partial<Message>): Message {
  const id = generateMockId("msg");
  return {
    _id: id,
    conversationId: generateMockId("conv"),
    role: "user",
    content: `Test message ${entityIdCounter}`,
    timestamp: new Date(),
    ...overrides,
  };
}

/**
 * Create a mock assistant message for testing
 */
export function createMockAssistantMessage(
  overrides?: Partial<Message>
): Message {
  return createMockMessage({
    role: "assistant",
    content: "Test assistant response",
    ...overrides,
  });
}

/**
 * Create a mock system message for testing
 */
export function createMockSystemMessage(overrides?: Partial<Message>): Message {
  return createMockMessage({
    role: "system",
    content: "Test system message",
    ...overrides,
  });
}

/**
 * Create a mock tool message for testing
 */
export function createMockToolMessage(overrides?: Partial<Message>): Message {
  return createMockMessage({
    role: "tool",
    content: "Tool execution result",
    toolCalls: [createMockToolCall()],
    toolResults: [createMockToolResult()],
    ...overrides,
  });
}

/**
 * Create a mock tool call for testing
 */
export function createMockToolCall(overrides?: Partial<ToolCall>): ToolCall {
  const id = generateMockId("call");
  return {
    id,
    name: "test_tool",
    arguments: { param: "value" },
    ...overrides,
  };
}

/**
 * Create a mock tool result for testing
 */
export function createMockToolResult(
  overrides?: Partial<ToolResult>
): ToolResult {
  return {
    toolCallId: generateMockId("call"),
    content: "Tool result",
    isError: false,
    ...overrides,
  };
}

/**
 * Create a mock user for testing
 */
export function createMockUser(overrides?: Partial<User>): User {
  const id = generateMockId("user");
  return {
    id,
    email: `user-${entityIdCounter}@example.com`,
    preferences: {
      defaultMcpServers: [],
      theme: "light",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ============================================================================
// Mock Socket Factory
// ============================================================================

/**
 * Mock socket interface for testing
 */
export interface MockSocket {
  id: string;
  invoke: ReturnType<typeof createMockFn>;
  transmit: ReturnType<typeof createMockFn>;
  procedure: ReturnType<typeof createMockFn>;
  listener: ReturnType<typeof createMockFn>;
  connect: ReturnType<typeof createMockFn>;
  disconnect: ReturnType<typeof createMockFn>;
}

/**
 * Create a simple mock function that can be used with any test framework
 */
export function createMockFn<T = unknown>(): {
  (...args: unknown[]): T | undefined;
  calls: unknown[][];
  mockReturnValue: (value: T) => void;
  mockResolvedValue: (value: T) => void;
  mockRejectedValue: (error: Error) => void;
  mockImplementation: (impl: (...args: unknown[]) => T) => void;
  mockClear: () => void;
} {
  let returnValue: T | undefined;
  let resolvedValue: T | undefined;
  let rejectedValue: Error | undefined;
  let implementation: ((...args: unknown[]) => T) | undefined;
  const calls: unknown[][] = [];

  const mockFn = (...args: unknown[]): T | undefined => {
    calls.push(args);
    if (implementation) {
      return implementation(...args);
    }
    if (rejectedValue) {
      throw rejectedValue;
    }
    if (resolvedValue !== undefined) {
      return resolvedValue;
    }
    return returnValue;
  };

  mockFn.calls = calls;
  mockFn.mockReturnValue = (value: T) => {
    returnValue = value;
  };
  mockFn.mockResolvedValue = (value: T) => {
    resolvedValue = value;
  };
  mockFn.mockRejectedValue = (error: Error) => {
    rejectedValue = error;
  };
  mockFn.mockImplementation = (impl: (...args: unknown[]) => T) => {
    implementation = impl;
  };
  mockFn.mockClear = () => {
    calls.length = 0;
    returnValue = undefined;
    resolvedValue = undefined;
    rejectedValue = undefined;
    implementation = undefined;
  };

  return mockFn;
}

/**
 * Create a mock socket for testing
 */
export function createMockSocket(): MockSocket {
  return {
    id: generateMockId("socket"),
    invoke: createMockFn(),
    transmit: createMockFn(),
    procedure: createMockFn(),
    listener: createMockFn(),
    connect: createMockFn(),
    disconnect: createMockFn(),
  };
}

// ============================================================================
// Mock Database Helpers
// ============================================================================

/**
 * Mock MongoDB collection interface
 */
export interface MockCollection<T = unknown> {
  findOne: ReturnType<typeof createMockFn>;
  find: ReturnType<typeof createMockFn>;
  insertOne: ReturnType<typeof createMockFn>;
  updateOne: ReturnType<typeof createMockFn>;
  deleteOne: ReturnType<typeof createMockFn>;
  countDocuments: ReturnType<typeof createMockFn>;
  findOneAndUpdate: ReturnType<typeof createMockFn>;
  data: T[];
}

/**
 * Create a mock MongoDB collection
 */
export function createMockCollection<T = unknown>(): MockCollection<T> {
  return {
    findOne: createMockFn(),
    find: createMockFn(),
    insertOne: createMockFn(),
    updateOne: createMockFn(),
    deleteOne: createMockFn(),
    countDocuments: createMockFn(),
    findOneAndUpdate: createMockFn(),
    data: [],
  };
}

/**
 * Mock PostgreSQL pool interface
 */
export interface MockPool {
  query: ReturnType<typeof createMockFn>;
  connect: ReturnType<typeof createMockFn>;
  end: ReturnType<typeof createMockFn>;
}

/**
 * Create a mock PostgreSQL pool
 */
export function createMockPool(): MockPool {
  return {
    query: createMockFn(),
    connect: createMockFn(),
    end: createMockFn(),
  };
}
