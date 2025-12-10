import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { MCPClient } from "./client.js";
import type { MCPServerConfig } from "./types.js";

// Mock the MCP SDK
vi.mock("@modelcontextprotocol/sdk/client/index.js", () => ({
  Client: vi.fn().mockImplementation(() => ({
    connect: vi.fn().mockResolvedValue(undefined),
    listTools: vi.fn().mockResolvedValue({
      tools: [
        {
          name: "test-tool",
          description: "A test tool",
          inputSchema: {
            type: "object",
            properties: {},
          },
        },
      ],
    }),
    callTool: vi.fn().mockResolvedValue({
      content: [{ type: "text", text: "test result" }],
    }),
    close: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock("@modelcontextprotocol/sdk/client/stdio.js", () => ({
  StdioClientTransport: vi.fn().mockImplementation(() => ({})),
}));

describe("MCPClient", () => {
  let config: MCPServerConfig;

  beforeEach(() => {
    config = {
      name: "test-server",
      endpoint: "stdio://test",
      type: "stdio",
      command: "test-command",
      args: ["arg1", "arg2"],
      healthCheckInterval: 60000,
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("constructor", () => {
    it("should create a client with the given config", () => {
      const client = new MCPClient(config);
      expect(client).toBeDefined();
      expect(client.getName()).toBe("test-server");
    });
  });

  describe("connect", () => {
    it("should connect to stdio server and fetch tools", async () => {
      const client = new MCPClient(config);
      await client.connect();

      expect(client.isConnected()).toBe(true);
      expect(client.getTools()).toHaveLength(1);
      expect(client.getTools()[0].name).toBe("test-tool");
    });

    it("should throw error if stdio server has no command", async () => {
      const invalidConfig = { ...config, command: undefined };
      const client = new MCPClient(invalidConfig);

      await expect(client.connect()).rejects.toThrow(
        "stdio server test-server requires a command"
      );
    });

    it("should throw error for unsupported server type", async () => {
      const invalidConfig = { ...config, type: "http" as const };
      const client = new MCPClient(invalidConfig);

      await expect(client.connect()).rejects.toThrow("Unsupported MCP server type: http");
    });

    it("should not reconnect if already connected", async () => {
      const client = new MCPClient(config);
      await client.connect();
      await client.connect();

      expect(client.isConnected()).toBe(true);
    });
  });

  describe("getTools", () => {
    it("should return empty array before connection", () => {
      const client = new MCPClient(config);
      expect(client.getTools()).toEqual([]);
    });

    it("should return tools after connection", async () => {
      const client = new MCPClient(config);
      await client.connect();

      const tools = client.getTools();
      expect(tools).toHaveLength(1);
      expect(tools[0].name).toBe("test-tool");
    });
  });

  describe("executeTool", () => {
    it("should execute tool and return result", async () => {
      const client = new MCPClient(config);
      await client.connect();

      const result = await client.executeTool("test-tool", { param: "value" });

      expect(result).toBeDefined();
      expect(result.content).toBeDefined();
    });

    it("should throw error if not connected", async () => {
      const client = new MCPClient(config);

      await expect(client.executeTool("test-tool", {})).rejects.toThrow(
        "MCP client test-server is not connected"
      );
    });
  });

  describe("disconnect", () => {
    it("should disconnect from server", async () => {
      const client = new MCPClient(config);
      await client.connect();
      expect(client.isConnected()).toBe(true);

      await client.disconnect();
      expect(client.isConnected()).toBe(false);
    });

    it("should not error if disconnecting when not connected", async () => {
      const client = new MCPClient(config);
      await expect(client.disconnect()).resolves.not.toThrow();
    });
  });

  describe("isConnected", () => {
    it("should return false before connection", () => {
      const client = new MCPClient(config);
      expect(client.isConnected()).toBe(false);
    });

    it("should return true after connection", async () => {
      const client = new MCPClient(config);
      await client.connect();
      expect(client.isConnected()).toBe(true);
    });

    it("should return false after disconnection", async () => {
      const client = new MCPClient(config);
      await client.connect();
      await client.disconnect();
      expect(client.isConnected()).toBe(false);
    });
  });

  describe("getName", () => {
    it("should return server name", () => {
      const client = new MCPClient(config);
      expect(client.getName()).toBe("test-server");
    });
  });
});
