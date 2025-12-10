import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { MCPClient } from "./client.js";
import { MCPRegistry } from "./registry.js";
import type { MCPServerConfig } from "./types.js";

// Mock MCPClient
vi.mock("./client.js", () => ({
  MCPClient: vi.fn().mockImplementation((config: MCPServerConfig) => {
    const tools = [
      {
        name: "tool1",
        description: "Tool 1",
        inputSchema: { type: "object" },
      },
      {
        name: "tool2",
        description: "Tool 2",
        inputSchema: { type: "object" },
      },
    ];

    return {
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn().mockResolvedValue(undefined),
      getTools: vi.fn().mockReturnValue(tools),
      executeTool: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "result" }],
      }),
      isConnected: vi.fn().mockReturnValue(true),
      getName: vi.fn().mockReturnValue(config.name),
    };
  }),
}));

describe("MCPRegistry", () => {
  let registry: MCPRegistry;
  let config1: MCPServerConfig;
  let config2: MCPServerConfig;

  beforeEach(() => {
    vi.useFakeTimers();
    registry = new MCPRegistry();
    config1 = {
      name: "server1",
      endpoint: "stdio://test1",
      type: "stdio",
      command: "test-command1",
      healthCheckInterval: 60000,
    };
    config2 = {
      name: "server2",
      endpoint: "stdio://test2",
      type: "stdio",
      command: "test-command2",
      healthCheckInterval: 60000,
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  describe("register", () => {
    it("should register a new MCP server", async () => {
      await registry.register(config1);

      expect(registry.getServerNames()).toContain("server1");
      expect(registry.isHealthy("server1")).toBe(true);
    });

    it("should register multiple MCP servers", async () => {
      await registry.register(config1);
      await registry.register(config2);

      expect(registry.getServerNames()).toContain("server1");
      expect(registry.getServerNames()).toContain("server2");
      expect(registry.getServerNames()).toHaveLength(2);
    });

    it("should create MCPClient and connect", async () => {
      await registry.register(config1);

      expect(MCPClient).toHaveBeenCalledWith(config1);
    });
  });

  describe("deregister", () => {
    it("should deregister an MCP server", async () => {
      await registry.register(config1);
      expect(registry.getServerNames()).toContain("server1");

      await registry.deregister("server1");
      expect(registry.getServerNames()).not.toContain("server1");
    });

    it("should handle deregistering non-existent server", async () => {
      await expect(registry.deregister("nonexistent")).resolves.not.toThrow();
    });

    it("should disconnect client on deregister", async () => {
      await registry.register(config1);
      const mockClient = vi.mocked(MCPClient).mock.results[0].value;

      await registry.deregister("server1");
      expect(mockClient.disconnect).toHaveBeenCalled();
    });
  });

  describe("getAllTools", () => {
    it("should return empty array when no servers registered", () => {
      const tools = registry.getAllTools();
      expect(tools).toEqual([]);
    });

    it("should return tools from all healthy servers", async () => {
      await registry.register(config1);
      await registry.register(config2);

      const tools = registry.getAllTools();

      expect(tools).toHaveLength(4); // 2 tools from each server
      expect(tools[0].name).toBe("mcp.server1.tool1");
      expect(tools[1].name).toBe("mcp.server1.tool2");
      expect(tools[2].name).toBe("mcp.server2.tool1");
      expect(tools[3].name).toBe("mcp.server2.tool2");
    });

    it("should include proper tags and permissions", async () => {
      await registry.register(config1);

      const tools = registry.getAllTools();
      expect(tools[0].tags).toContain("mcp");
      expect(tools[0].tags).toContain("server1");
      expect(tools[0].permissions).toContain("mcp.execute");
    });

    it("should exclude tools from unhealthy servers", async () => {
      await registry.register(config1);
      await registry.register(config2);

      // Manually mark server1 as unhealthy by accessing private field
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (registry as any).healthStatus.set("server1", false);

      const tools = registry.getAllTools();

      // Should only have tools from server2
      expect(tools).toHaveLength(2);
      expect(tools[0].name).toBe("mcp.server2.tool1");
    });
  });

  describe("executeTool", () => {
    it("should execute tool on the correct server", async () => {
      await registry.register(config1);
      const mockClient = vi.mocked(MCPClient).mock.results[0].value;

      const result = await registry.executeTool("mcp.server1.tool1", { param: "value" });

      expect(mockClient.executeTool).toHaveBeenCalledWith("tool1", { param: "value" });
      expect(result.content).toBeDefined();
    });

    it("should handle tool names with dots", async () => {
      await registry.register(config1);
      const mockClient = vi.mocked(MCPClient).mock.results[0].value;

      await registry.executeTool("mcp.server1.namespace.tool", { param: "value" });

      expect(mockClient.executeTool).toHaveBeenCalledWith("namespace.tool", { param: "value" });
    });

    it("should throw error for invalid tool name format", async () => {
      await expect(registry.executeTool("invalid", {})).rejects.toThrow(
        "Invalid MCP tool name format: invalid"
      );
    });

    it("should throw error for non-existent server", async () => {
      await expect(registry.executeTool("mcp.nonexistent.tool", {})).rejects.toThrow(
        "MCP server not found: nonexistent"
      );
    });

    it("should throw error for unhealthy server", async () => {
      await registry.register(config1);

      // Manually mark server as unhealthy by accessing private field
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (registry as any).healthStatus.set("server1", false);

      await expect(registry.executeTool("mcp.server1.tool1", {})).rejects.toThrow(
        "MCP server server1 is unavailable"
      );
    });
  });

  describe("getHealthStatus", () => {
    it("should return health status of all servers", async () => {
      await registry.register(config1);
      await registry.register(config2);

      const healthStatus = registry.getHealthStatus();

      expect(healthStatus.get("server1")).toBe(true);
      expect(healthStatus.get("server2")).toBe(true);
    });
  });

  describe("isHealthy", () => {
    it("should return true for healthy server", async () => {
      await registry.register(config1);
      expect(registry.isHealthy("server1")).toBe(true);
    });

    it("should return false for unhealthy server", async () => {
      await registry.register(config1);

      // Manually mark server as unhealthy by accessing private field
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (registry as any).healthStatus.set("server1", false);

      expect(registry.isHealthy("server1")).toBe(false);
    });

    it("should return false for non-existent server", () => {
      expect(registry.isHealthy("nonexistent")).toBe(false);
    });
  });

  describe("getServerNames", () => {
    it("should return empty array when no servers registered", () => {
      expect(registry.getServerNames()).toEqual([]);
    });

    it("should return all registered server names", async () => {
      await registry.register(config1);
      await registry.register(config2);

      const names = registry.getServerNames();
      expect(names).toContain("server1");
      expect(names).toContain("server2");
      expect(names).toHaveLength(2);
    });
  });

  describe("health checks", () => {
    it("should start health check on registration", async () => {
      await registry.register(config1);

      // Health check should be scheduled
      expect(vi.getTimerCount()).toBeGreaterThan(0);
    });

    it("should update health status on successful check", async () => {
      await registry.register(config1);
      const mockClient = vi.mocked(MCPClient).mock.results[0].value;

      mockClient.isConnected = vi.fn().mockReturnValue(true);

      // Advance time to trigger health check
      await vi.advanceTimersByTimeAsync(60000);

      expect(registry.isHealthy("server1")).toBe(true);
    });

    it("should mark server unhealthy on failed check", async () => {
      await registry.register(config1);
      const mockClient = vi.mocked(MCPClient).mock.results[0].value;

      // Simulate connection failure
      mockClient.isConnected = vi.fn().mockReturnValue(false);

      // Advance time to trigger health check
      await vi.advanceTimersByTimeAsync(60000);

      expect(registry.isHealthy("server1")).toBe(false);
    });
  });

  describe("shutdown", () => {
    it("should disconnect all clients", async () => {
      await registry.register(config1);
      await registry.register(config2);

      const mockClient1 = vi.mocked(MCPClient).mock.results[0].value;
      const mockClient2 = vi.mocked(MCPClient).mock.results[1].value;

      await registry.shutdown();

      expect(mockClient1.disconnect).toHaveBeenCalled();
      expect(mockClient2.disconnect).toHaveBeenCalled();
    });

    it("should clear all health check timers", async () => {
      await registry.register(config1);
      await registry.register(config2);

      const timersBefore = vi.getTimerCount();
      expect(timersBefore).toBeGreaterThan(0);

      await registry.shutdown();

      const timersAfter = vi.getTimerCount();
      expect(timersAfter).toBe(0);
    });

    it("should clear all clients and health status", async () => {
      await registry.register(config1);
      await registry.register(config2);

      await registry.shutdown();

      expect(registry.getServerNames()).toEqual([]);
      expect(registry.getAllTools()).toEqual([]);
    });
  });
});
