// MCP executor tests

import { ValidationError } from "@chatmq/shared";
import { describe, it, expect, jest, beforeEach } from "@jest/globals";

import type { ToolCall } from "../openai/types.js";

import { MCPExecutor } from "./executor.js";
import type { ToolExecutionContext, MCPToolCallResponse, ToolPermissionMapping } from "./types.js";

describe("MCPExecutor", () => {
  let executor: MCPExecutor;
  let mockSocket: {
    invoke: jest.Mock<(method: string, data: unknown) => Promise<MCPToolCallResponse>>;
  };
  let context: ToolExecutionContext;

  beforeEach(() => {
    // Reset executor
    executor = new MCPExecutor();

    // Create mock socket
    mockSocket = {
      invoke: jest.fn<(method: string, data: unknown) => Promise<MCPToolCallResponse>>(),
    };

    // Create test context
    context = {
      userContext: {
        userId: "test-user",
        roles: ["user"],
        email: "test@example.com",
        permissions: ["mcp.use", "mcp.github.read"],
      },
      socket: mockSocket as unknown as ToolExecutionContext["socket"],
      correlationId: "test-correlation-id",
    };
  });

  describe("executeToolCall", () => {
    it("should execute a valid tool call successfully", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: JSON.stringify({ repo: "test/repo", issue: 1 }),
        },
      };

      const mockResponse: MCPToolCallResponse = {
        success: true,
        data: { title: "Test Issue", state: "open" },
      };

      mockSocket.invoke.mockResolvedValue(mockResponse);

      const result = await executor.executeToolCall(toolCall, context);

      expect(result).toEqual({
        tool_call_id: "call_123",
        role: "tool",
        name: "github.issues.read",
        content: JSON.stringify({ title: "Test Issue", state: "open" }),
      });

      expect(mockSocket.invoke).toHaveBeenCalledWith("mcp.tool.execute", {
        toolName: "github.issues.read",
        arguments: { repo: "test/repo", issue: 1 },
        context: context.userContext,
        correlationId: "test-correlation-id",
      });
    });

    it("should handle tool execution errors gracefully", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: JSON.stringify({ repo: "test/repo" }),
        },
      };

      mockSocket.invoke.mockRejectedValue(new Error("Tool execution failed"));

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.role).toBe("tool");
      expect(result.content).toContain("Tool execution failed");
      // Error is wrapped in ServiceUnavailableError, so code will be SERVICE_UNAVAILABLE
      expect(result.content).toContain("SERVICE_UNAVAILABLE");
    });

    it("should validate tool call structure", async () => {
      const invalidToolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "",
          arguments: "",
        },
      };

      const result = await executor.executeToolCall(invalidToolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain("Invalid tool call structure");
    });

    it("should handle invalid JSON arguments", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{invalid json}",
        },
      };

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain("Invalid tool arguments JSON");
    });

    it("should allow admin users to execute any tool", async () => {
      const adminContext: ToolExecutionContext = {
        ...context,
        userContext: {
          userId: "admin-user",
          roles: ["admin"],
          permissions: [],
        },
      };

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.create",
          arguments: JSON.stringify({ repo: "test/repo", title: "New issue" }),
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: { id: 1 } });

      const result = await executor.executeToolCall(toolCall, adminContext);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain('"id":1');
      expect(mockSocket.invoke).toHaveBeenCalled();
    });

    it("should deny unauthorized users from executing tools", async () => {
      const unauthorizedContext: ToolExecutionContext = {
        ...context,
        userContext: {
          userId: "user",
          roles: ["user"],
          permissions: ["mcp.use"], // Missing mcp.github.write
        },
      };

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.create",
          arguments: JSON.stringify({ repo: "test/repo", title: "New issue" }),
        },
      };

      const result = await executor.executeToolCall(toolCall, unauthorizedContext);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain("does not have permission");
      expect(mockSocket.invoke).not.toHaveBeenCalled();
    });

    it("should handle tool execution timeout", async () => {
      const shortTimeoutExecutor = new MCPExecutor(undefined, 100);

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: JSON.stringify({ repo: "test/repo" }),
        },
      };

      // Simulate slow response
      mockSocket.invoke.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ success: true }), 200))
      );

      const result = await shortTimeoutExecutor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain("timeout");
    });

    it("should handle empty arguments", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.list",
          arguments: "",
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: [] });

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(mockSocket.invoke).toHaveBeenCalledWith("mcp.tool.execute", {
        toolName: "github.issues.list",
        arguments: {},
        context: context.userContext,
        correlationId: "test-correlation-id",
      });
    });
  });

  describe("executeToolCalls", () => {
    it("should execute multiple tool calls in parallel", async () => {
      const toolCalls: ToolCall[] = [
        {
          id: "call_1",
          type: "function",
          function: {
            name: "github.issues.read",
            arguments: JSON.stringify({ issue: 1 }),
          },
        },
        {
          id: "call_2",
          type: "function",
          function: {
            name: "github.issues.read",
            arguments: JSON.stringify({ issue: 2 }),
          },
        },
      ];

      mockSocket.invoke
        .mockResolvedValueOnce({ success: true, data: { id: 1 } })
        .mockResolvedValueOnce({ success: true, data: { id: 2 } });

      const results = await executor.executeToolCalls(toolCalls, context);

      expect(results).toHaveLength(2);
      expect(results[0]?.tool_call_id).toBe("call_1");
      expect(results[1]?.tool_call_id).toBe("call_2");
      expect(mockSocket.invoke).toHaveBeenCalledTimes(2);
    });

    it("should return empty array for empty tool calls", async () => {
      const results = await executor.executeToolCalls([], context);
      expect(results).toEqual([]);
    });

    it("should continue executing even if one tool fails", async () => {
      const toolCalls: ToolCall[] = [
        {
          id: "call_1",
          type: "function",
          function: {
            name: "github.issues.read",
            arguments: JSON.stringify({ issue: 1 }),
          },
        },
        {
          id: "call_2",
          type: "function",
          function: {
            name: "github.issues.read",
            arguments: JSON.stringify({ issue: 2 }),
          },
        },
      ];

      mockSocket.invoke
        .mockRejectedValueOnce(new Error("Failed"))
        .mockResolvedValueOnce({ success: true, data: { id: 2 } });

      const results = await executor.executeToolCalls(toolCalls, context);

      expect(results).toHaveLength(2);
      expect(results[0]?.content).toContain("Failed");
      expect(results[1]?.content).toContain('"id":2');
    });
  });

  describe("permission checking", () => {
    it("should match exact tool names", async () => {
      const customMappings: ToolPermissionMapping[] = [
        { pattern: "test.tool.exact", permission: "test.exact" },
      ];

      const customExecutor = new MCPExecutor(customMappings);

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "test.tool.exact",
          arguments: "{}",
        },
      };

      const contextWithPermission: ToolExecutionContext = {
        ...context,
        userContext: {
          ...context.userContext,
          permissions: ["test.exact"],
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: {} });

      const result = await customExecutor.executeToolCall(toolCall, contextWithPermission);

      expect(result.tool_call_id).toBe("call_123");
      expect(mockSocket.invoke).toHaveBeenCalled();
    });

    it("should match wildcard patterns", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.pr.list",
          arguments: "{}",
        },
      };

      const contextWithPermission: ToolExecutionContext = {
        ...context,
        userContext: {
          ...context.userContext,
          permissions: ["mcp.github.read"],
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: [] });

      const result = await executor.executeToolCall(toolCall, contextWithPermission);

      expect(result.tool_call_id).toBe("call_123");
      expect(mockSocket.invoke).toHaveBeenCalled();
    });

    it("should use most specific pattern match", async () => {
      const customMappings: ToolPermissionMapping[] = [
        { pattern: "service.*", permission: "service.read" },
        { pattern: "service.admin.*", permission: "service.admin" },
        { pattern: "*", permission: "basic" },
      ];

      const customExecutor = new MCPExecutor(customMappings);

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "service.admin.delete",
          arguments: "{}",
        },
      };

      const contextWithPermission: ToolExecutionContext = {
        ...context,
        userContext: {
          ...context.userContext,
          permissions: ["service.admin"],
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: {} });

      const result = await customExecutor.executeToolCall(toolCall, contextWithPermission);

      expect(result.tool_call_id).toBe("call_123");
      expect(mockSocket.invoke).toHaveBeenCalled();
    });

    it("should fall back to default permission for unmatched tools", async () => {
      const customMappings: ToolPermissionMapping[] = [
        { pattern: "*", permission: "mcp.use" },
      ];

      const customExecutor = new MCPExecutor(customMappings);

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "unknown.tool",
          arguments: "{}",
        },
      };

      const contextWithPermission: ToolExecutionContext = {
        ...context,
        userContext: {
          ...context.userContext,
          permissions: ["mcp.use"],
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: {} });

      const result = await customExecutor.executeToolCall(toolCall, contextWithPermission);

      expect(result.tool_call_id).toBe("call_123");
      expect(mockSocket.invoke).toHaveBeenCalled();
    });
  });

  describe("error handling", () => {
    it("should convert AppError to tool result", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      const appError = new ValidationError("Invalid input", { field: "repo" });
      mockSocket.invoke.mockRejectedValue(appError);

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      // Error is wrapped in ServiceUnavailableError during RPC execution
      expect(result.content).toContain("SERVICE_UNAVAILABLE");
      expect(result.content).toContain("Invalid input");
    });

    it("should handle RPC errors", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      mockSocket.invoke.mockRejectedValue(new Error("RPC connection lost"));

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain("RPC connection lost");
    });

    it("should handle non-Error exceptions", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      mockSocket.invoke.mockRejectedValue("String error");

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.tool_call_id).toBe("call_123");
      expect(result.content).toContain("String error");
    });
  });

  describe("tool result format", () => {
    it("should include tool name in result", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: { id: 1 } });

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.name).toBe("github.issues.read");
    });

    it("should always return role as 'tool'", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: {} });

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.role).toBe("tool");
    });

    it("should serialize result data as JSON string", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      const complexData = {
        nested: { array: [1, 2, 3], object: { key: "value" } },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: complexData });

      const result = await executor.executeToolCall(toolCall, context);

      expect(JSON.parse(result.content)).toEqual(complexData);
    });

    it("should handle null/undefined data", async () => {
      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "github.issues.read",
          arguments: "{}",
        },
      };

      mockSocket.invoke.mockResolvedValue({ success: true, data: null });

      const result = await executor.executeToolCall(toolCall, context);

      expect(result.content).toBe("{}");
    });
  });
});
