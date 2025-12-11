import type { FunctionRegistration } from "@chatmq/shared";

import { MCPClient } from "./client.js";
import type { MCPServerConfig, MCPToolResult } from "./types.js";

/**
 * Registry for managing multiple MCP servers and their tools
 */
export class MCPRegistry {
  private clients = new Map<string, MCPClient>();
  private healthStatus = new Map<string, boolean>();
  private healthCheckTimers = new Map<string, NodeJS.Timeout>();

  /**
   * Register a new MCP server
   */
  async register(config: MCPServerConfig): Promise<void> {
    const client = new MCPClient(config);
    await client.connect();

    this.clients.set(config.name, client);
    this.healthStatus.set(config.name, true);

    // Start health check
    this.startHealthCheck(config);
  }

  /**
   * Deregister an MCP server
   */
  async deregister(name: string): Promise<void> {
    const client = this.clients.get(name);
    if (client) {
      await client.disconnect();
      this.clients.delete(name);
    }

    this.healthStatus.delete(name);

    // Stop health check
    const timer = this.healthCheckTimers.get(name);
    if (timer) {
      clearInterval(timer);
      this.healthCheckTimers.delete(name);
    }
  }

  /**
   * Get all tools from all healthy MCP servers
   * Tools are prefixed with "mcp.{serverName}."
   */
  getAllTools(): FunctionRegistration[] {
    const tools: FunctionRegistration[] = [];

    for (const [serverName, client] of this.clients) {
      if (!this.healthStatus.get(serverName)) {
        continue;
      }

      for (const tool of client.getTools()) {
        tools.push({
          name: `mcp.${serverName}.${tool.name}`,
          tags: ["mcp", serverName],
          permissions: ["mcp.execute"],
          description: tool.description || `${tool.name} from ${serverName}`,
        });
      }
    }

    return tools;
  }

  /**
   * Execute a tool on the appropriate MCP server
   * Tool name format: "mcp.{serverName}.{toolName}"
   */
  async executeTool(fullName: string, args: Record<string, unknown>): Promise<MCPToolResult> {
    // Parse: mcp.{serverName}.{toolName}
    const parts = fullName.split(".");
    if (parts.length < 3 || parts[0] !== "mcp") {
      throw new Error(`Invalid MCP tool name format: ${fullName}`);
    }

    const serverName = parts[1] as string; // Safe because we checked parts.length >= 3
    const toolName = parts.slice(2).join(".");

    const client = this.clients.get(serverName);
    if (!client) {
      throw new Error(`MCP server not found: ${serverName}`);
    }

    if (!this.healthStatus.get(serverName)) {
      throw new Error(`MCP server ${serverName} is unavailable`);
    }

    return client.executeTool(toolName, args);
  }

  /**
   * Get health status of all servers
   */
  getHealthStatus(): Map<string, boolean> {
    return new Map(this.healthStatus);
  }

  /**
   * Check if a specific server is healthy
   */
  isHealthy(serverName: string): boolean {
    return this.healthStatus.get(serverName) || false;
  }

  /**
   * Get list of all registered server names
   */
  getServerNames(): string[] {
    return Array.from(this.clients.keys());
  }

  /**
   * Get status of all servers for metrics/health check
   */
  getServerStatus(): Array<{ name: string; status: string }> {
    return Array.from(this.clients.keys()).map((name) => ({
      name,
      status: this.healthStatus.get(name) ? "connected" : "disconnected",
    }));
  }

  /**
   * Start periodic health check for a server
   */
  private startHealthCheck(config: MCPServerConfig): void {
    const timer = setInterval(async () => {
      try {
        const client = this.clients.get(config.name);
        if (client && client.isConnected()) {
          // Simple health check: verify client is still connected
          // More sophisticated checks could list tools or ping
          this.healthStatus.set(config.name, true);
        } else {
          this.healthStatus.set(config.name, false);
        }
      } catch (error) {
        console.error(`[c-mcp-router] Health check failed for ${config.name}:`, error);
        this.healthStatus.set(config.name, false);
      }
    }, config.healthCheckInterval);

    this.healthCheckTimers.set(config.name, timer);
  }

  /**
   * Shutdown all servers and cleanup
   */
  async shutdown(): Promise<void> {
    // Stop all health checks
    for (const timer of this.healthCheckTimers.values()) {
      clearInterval(timer);
    }
    this.healthCheckTimers.clear();

    // Disconnect all clients
    const disconnectPromises = Array.from(this.clients.values()).map((client) =>
      client.disconnect()
    );
    await Promise.all(disconnectPromises);

    this.clients.clear();
    this.healthStatus.clear();
  }
}
