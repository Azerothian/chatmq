// Shared type definitions for ChatMQ

// Knowledge Base types
export * from "./knowledge-base.js";

export interface UserContext {
  userId: string;
  roles: string[];
  email?: string;
  permissions?: string[];
  anonymous?: boolean;
  /** Whether this context represents a registered service (for service-to-service calls) */
  isService?: boolean;
}

export interface RPCRequest<T = unknown> {
  method: string;
  params: T;
  context: UserContext;
  correlationId: string;
}

export interface RPCResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface FunctionRegistration {
  name: string;
  tags: string[];
  permissions?: string[];
  description?: string;
}

export interface ClientInfo {
  id: string;
  name: string;
  version: string;
  functions: FunctionRegistration[];
  online: boolean;
  lastHeartbeat: Date;
}

// Data models
export interface Conversation {
  _id: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  title: string;
  metadata: {
    workflowState?: string;
    mcpServersUsed: string[];
    totalTokens: number;
  };
  status: "active" | "archived";
}

export interface Message {
  _id: string;
  conversationId: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  timestamp: Date;
  tokens?: number;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  content: string;
  isError?: boolean;
}

export interface User {
  id: string;
  email: string;
  preferences: {
    defaultMcpServers: string[];
    theme: "light" | "dark";
  };
  createdAt: Date;
  updatedAt: Date;
}
