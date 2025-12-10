// MCP tool execution types

import type { UserContext } from "@chatmq/shared";
import type { AGClientSocket } from "socketcluster-client";

/**
 * Context required for executing MCP tools
 */
export interface ToolExecutionContext {
  /** User context with permissions and roles */
  userContext: UserContext;
  /** Socket connection to cserv for RPC */
  socket: AGClientSocket;
  /** Request correlation ID for tracking */
  correlationId: string;
}

/**
 * Result of a tool execution
 */
export interface ToolResult {
  /** ID of the tool call this result is for */
  tool_call_id: string;
  /** Role is always 'tool' for tool results */
  role: "tool";
  /** Result content as a JSON string */
  content: string;
  /** Optional tool name */
  name?: string;
}

/**
 * Error that occurred during tool execution
 */
export interface ToolExecutionError {
  /** Tool call ID that failed */
  toolCallId: string;
  /** Error details */
  error: {
    code: string;
    message: string;
  };
}

/**
 * MCP tool call request sent to cserv
 */
export interface MCPToolCallRequest {
  /** Name of the tool to execute */
  toolName: string;
  /** Parsed arguments object */
  arguments: Record<string, unknown>;
  /** User context for permission checking */
  context: UserContext;
  /** Correlation ID for tracking */
  correlationId: string;
}

/**
 * Response from MCP tool execution
 */
export interface MCPToolCallResponse {
  /** Whether the execution was successful */
  success: boolean;
  /** Result data if successful */
  data?: unknown;
  /** Error information if failed */
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Permission mapping for tools
 * Maps tool name patterns to required permissions
 */
export interface ToolPermissionMapping {
  /** Tool name or pattern (e.g., 'github.*', 'github.issues.create') */
  pattern: string;
  /** Required permission (e.g., 'mcp.github.read', 'mcp.github.write') */
  permission: string;
}
