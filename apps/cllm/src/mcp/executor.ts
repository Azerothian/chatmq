// MCP tool execution logic

import { AuthorizationError, ServiceUnavailableError, ValidationError } from "@chatmq/shared";

import type { ToolCall } from "../openai/types.js";

import type {
  MCPToolCallRequest,
  MCPToolCallResponse,
  ToolExecutionContext,
  ToolPermissionMapping,
  ToolResult,
} from "./types.js";

/**
 * Default tool permission mappings
 * Maps tool name patterns to required permissions
 */
const DEFAULT_PERMISSION_MAPPINGS: ToolPermissionMapping[] = [
  // GitHub tools
  { pattern: "github.issues.create", permission: "mcp.github.write" },
  { pattern: "github.issues.update", permission: "mcp.github.write" },
  { pattern: "github.issues.read", permission: "mcp.github.read" },
  { pattern: "github.issues.*", permission: "mcp.github.read" },
  { pattern: "github.pr.create", permission: "mcp.github.write" },
  { pattern: "github.pr.update", permission: "mcp.github.write" },
  { pattern: "github.pr.*", permission: "mcp.github.read" },
  { pattern: "github.*", permission: "mcp.github.read" },

  // Filesystem tools
  { pattern: "filesystem.write", permission: "mcp.filesystem.write" },
  { pattern: "filesystem.read", permission: "mcp.filesystem.read" },
  { pattern: "filesystem.*", permission: "mcp.filesystem.read" },

  // Database tools
  { pattern: "database.write", permission: "mcp.database.write" },
  { pattern: "database.execute", permission: "mcp.database.write" },
  { pattern: "database.*", permission: "mcp.database.read" },

  // Default: all other tools require basic MCP access
  { pattern: "*", permission: "mcp.use" },
];

/**
 * Executor for MCP tool calls
 * Handles routing tool requests to MCP servers via cserv
 */
export class MCPExecutor {
  private permissionMappings: ToolPermissionMapping[];
  private timeout: number;

  constructor(
    permissionMappings: ToolPermissionMapping[] = DEFAULT_PERMISSION_MAPPINGS,
    timeout = 30000
  ) {
    this.permissionMappings = permissionMappings;
    this.timeout = timeout;
  }

  /**
   * Execute a single tool call
   */
  async executeToolCall(
    toolCall: ToolCall,
    context: ToolExecutionContext
  ): Promise<ToolResult> {
    try {
      // Validate tool call structure
      if (!toolCall.id || !toolCall.function?.name) {
        throw new ValidationError("Invalid tool call structure", {
          toolCall,
        });
      }

      const toolName = toolCall.function.name;

      // Check RBAC permissions
      await this.checkToolPermission(toolName, context);

      // Parse arguments
      let args: Record<string, unknown>;
      try {
        args = JSON.parse(toolCall.function.arguments || "{}");
      } catch (error) {
        throw new ValidationError("Invalid tool arguments JSON", {
          toolName,
          arguments: toolCall.function.arguments,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      // Execute tool via RPC to cserv
      const result = await this.executeToolRPC(toolName, args, context);

      // Return successful tool result
      return {
        tool_call_id: toolCall.id,
        role: "tool",
        name: toolName,
        content: JSON.stringify(result.data ?? {}),
      };
    } catch (error) {
      // Return error as tool result for LLM to handle
      return this.createErrorResult(toolCall.id, error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Execute multiple tool calls in parallel
   */
  async executeToolCalls(
    toolCalls: ToolCall[],
    context: ToolExecutionContext
  ): Promise<ToolResult[]> {
    if (!toolCalls || toolCalls.length === 0) {
      return [];
    }

    // Execute all tool calls in parallel
    const results = await Promise.all(
      toolCalls.map((toolCall) => this.executeToolCall(toolCall, context))
    );

    return results;
  }

  /**
   * Check if user has permission to execute a tool
   */
  private async checkToolPermission(
    toolName: string,
    context: ToolExecutionContext
  ): Promise<void> {
    const { userContext } = context;

    // Admin users can execute any tool
    if (userContext.roles?.includes("admin")) {
      return;
    }

    // Get required permission for this tool
    const requiredPermission = this.getToolPermission(toolName);

    // Check if user has the required permission
    const hasPermission = userContext.permissions?.includes(requiredPermission);

    if (!hasPermission) {
      throw new AuthorizationError(
        `User does not have permission to execute tool: ${toolName}`,
        {
          toolName,
          requiredPermission,
          userPermissions: userContext.permissions,
          userRoles: userContext.roles,
        }
      );
    }
  }

  /**
   * Get required permission for a tool based on permission mappings
   */
  private getToolPermission(toolName: string): string {
    // Find the most specific matching pattern
    // Sort by specificity (more specific patterns first)
    const sortedMappings = [...this.permissionMappings].sort((a, b) => {
      // Exact matches first
      if (a.pattern === toolName) return -1;
      if (b.pattern === toolName) return 1;

      // Count wildcards (fewer wildcards = more specific)
      const aWildcards = (a.pattern.match(/\*/g) || []).length;
      const bWildcards = (b.pattern.match(/\*/g) || []).length;
      if (aWildcards !== bWildcards) {
        return aWildcards - bWildcards;
      }

      // Longer patterns are more specific
      return b.pattern.length - a.pattern.length;
    });

    // Find first matching pattern
    for (const mapping of sortedMappings) {
      if (this.matchesPattern(toolName, mapping.pattern)) {
        return mapping.permission;
      }
    }

    // Default fallback
    return "mcp.use";
  }

  /**
   * Check if a tool name matches a pattern
   */
  private matchesPattern(toolName: string, pattern: string): boolean {
    // Exact match
    if (pattern === toolName) {
      return true;
    }

    // Wildcard match
    if (pattern === "*") {
      return true;
    }

    // Pattern with wildcards (e.g., "github.*")
    const regexPattern = pattern
      .replace(/\./g, "\\.") // Escape dots
      .replace(/\*/g, ".*"); // Convert * to .*

    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(toolName);
  }

  /**
   * Execute tool via RPC call to cserv
   */
  private async executeToolRPC(
    toolName: string,
    args: Record<string, unknown>,
    context: ToolExecutionContext
  ): Promise<MCPToolCallResponse> {
    const request: MCPToolCallRequest = {
      toolName,
      arguments: args,
      context: context.userContext,
      correlationId: context.correlationId,
    };

    try {
      // Call cserv's mcp.tool.execute RPC method
      const response = await Promise.race([
        context.socket.invoke("mcp.tool.execute", request),
        this.createTimeout(this.timeout),
      ]) as MCPToolCallResponse;

      return response;
    } catch (error) {
      if (error instanceof Error && error.message === "Tool execution timeout") {
        throw new ServiceUnavailableError(
          `Tool execution timeout after ${this.timeout}ms`,
          {
            toolName,
            timeout: this.timeout,
          }
        );
      }

      throw new ServiceUnavailableError(
        `Tool execution failed: ${error instanceof Error ? error.message : String(error)}`,
        {
          toolName,
          error: error instanceof Error ? error.message : String(error),
        }
      );
    }
  }

  /**
   * Create a timeout promise
   */
  private createTimeout(ms: number): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error("Tool execution timeout"));
      }, ms);
    });
  }

  /**
   * Create an error result for a failed tool execution
   */
  private createErrorResult(toolCallId: string, error: Error): ToolResult {
    // Extract error code if it exists (for AppError instances)
    const errorCode = "code" in error ? String((error as { code: string }).code) : "TOOL_EXECUTION_ERROR";

    return {
      tool_call_id: toolCallId,
      role: "tool",
      content: JSON.stringify({
        error: {
          code: errorCode,
          message: error.message,
        },
      }),
    };
  }
}

/**
 * Default singleton instance
 */
export const mcpExecutor = new MCPExecutor();
