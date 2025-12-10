import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import type { MCPServerConfig, MCPTool, MCPToolResult } from "./types.js";

/**
 * MCP Client wrapper for interacting with external MCP servers
 */
export class MCPClient {
  private client: Client;
  private tools: MCPTool[] = [];
  private connected = false;

  constructor(private config: MCPServerConfig) {
    this.client = new Client(
      {
        name: "chatmq-router",
        version: "1.0.0",
      },
      {
        capabilities: {},
      }
    );
  }

  /**
   * Connect to the MCP server and fetch available tools
   */
  async connect(): Promise<void> {
    if (this.connected) {
      return;
    }

    if (this.config.type === "stdio") {
      if (!this.config.command) {
        throw new Error(`stdio server ${this.config.name} requires a command`);
      }

      const transport = new StdioClientTransport({
        command: this.config.command,
        args: this.config.args || [],
      });

      await this.client.connect(transport);
    } else {
      throw new Error(`Unsupported MCP server type: ${this.config.type}`);
    }

    // Fetch available tools
    const { tools } = await this.client.listTools();
    this.tools = tools;
    this.connected = true;
  }

  /**
   * Get all available tools from this MCP server
   */
  getTools(): MCPTool[] {
    return this.tools;
  }

  /**
   * Execute a tool on the MCP server
   */
  async executeTool(name: string, args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.connected) {
      throw new Error(`MCP client ${this.config.name} is not connected`);
    }

    const result = await this.client.callTool({
      name,
      arguments: args,
    });

    return result as MCPToolResult;
  }

  /**
   * Disconnect from the MCP server
   */
  async disconnect(): Promise<void> {
    if (!this.connected) {
      return;
    }

    await this.client.close();
    this.connected = false;
  }

  /**
   * Check if client is connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Get server name
   */
  getName(): string {
    return this.config.name;
  }
}
