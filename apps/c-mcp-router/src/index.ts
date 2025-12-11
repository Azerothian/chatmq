import type { FunctionRegistration } from "@chatmq/shared";
import { getCservConfigFromEnv, startHeartbeat } from "@chatmq/shared";
import type { AGClientSocket } from "socketcluster-client";
import socketClusterClient from "socketcluster-client";

import { setupHealthHandler } from "./handlers/health.js";
import { setupToolHandlers } from "./handlers/tools.js";
import { MCPRegistry } from "./mcp/registry.js";
import type { MCPRouterConfig } from "./mcp/types.js";

/**
 * Create and initialize the MCP router client
 */
export async function createClient(config: MCPRouterConfig): Promise<{
  socket: AGClientSocket;
  registry: MCPRegistry;
  stopHeartbeat: () => void;
}> {
  const registry = new MCPRegistry();

  // Register all configured MCP servers
  for (const serverConfig of config.servers) {
    try {
      await registry.register(serverConfig);
      console.warn(
        `[c-mcp-router] Registered MCP server: ${serverConfig.name}`
      );
    } catch (error) {
      console.error(
        `[c-mcp-router] Failed to register ${serverConfig.name}:`,
        error
      );
    }
  }

  // Get all tools from all MCP servers
  const tools = registry.getAllTools();

  // Add health check endpoint
  const healthFunction: FunctionRegistration = {
    name: "mcp.router.health",
    tags: ["mcp", "router", "health"],
    permissions: ["authenticated"],
    description: "Get health status of all MCP servers",
  };

  const allFunctions = [...tools, healthFunction];

  // Connect to cserv using shared client utility
  // Note: c-mcp-router needs to pass dynamic functions (from registry) so we use
  // a slightly different approach - manual connection then register with dynamic functions
  const socket = socketClusterClient.create({
    hostname: config.cservHost,
    port: config.cservPort,
  });

  // Wait for connection
  await new Promise<void>((resolve, reject) => {
    (async () => {
      for await (const event of socket.listener("connect")) {
        console.warn("[c-mcp-router] Connected to cserv:", event);
        resolve();
        break;
      }
    })();

    (async () => {
      for await (const event of socket.listener("error")) {
        const errorEvent = event as { error: Error };
        console.error("[c-mcp-router] Connection error:", errorEvent.error);
        reject(errorEvent.error);
        break;
      }
    })();
  });

  // Register with cserv
  const result = await socket.invoke("register", {
    name: "c-mcp-router",
    version: "0.0.1",
    functions: allFunctions,
  });
  console.warn("[c-mcp-router] Registered with cserv:", result);
  console.warn(
    `[c-mcp-router] Registered ${tools.length} tools from ${config.servers.length} MCP servers`
  );

  // Start heartbeat using shared utility
  const heartbeatTimer = startHeartbeat(socket, "c-mcp-router");

  // Setup handlers
  setupToolHandlers(socket, registry);
  setupHealthHandler(socket, registry);

  // Handle graceful shutdown
  process.on("SIGINT", async () => {
    console.warn("[c-mcp-router] Shutting down...");
    clearInterval(heartbeatTimer);
    await registry.shutdown();
    socket.disconnect();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    console.warn("[c-mcp-router] Shutting down...");
    clearInterval(heartbeatTimer);
    await registry.shutdown();
    socket.disconnect();
    process.exit(0);
  });

  return {
    socket,
    registry,
    stopHeartbeat: () => clearInterval(heartbeatTimer),
  };
}

// Main entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  // Parse MCP server configurations from environment
  const mcpServersJson = process.env.MCP_SERVERS || "[]";
  let mcpServers;
  try {
    mcpServers = JSON.parse(mcpServersJson);
  } catch (error) {
    console.error(
      "[c-mcp-router] Failed to parse MCP_SERVERS environment variable:",
      error
    );
    console.error(
      "[c-mcp-router] Expected JSON array of server configurations"
    );
    process.exit(1);
  }

  const config: MCPRouterConfig = {
    ...getCservConfigFromEnv(),
    servers: mcpServers,
  };

  if (config.servers.length === 0) {
    console.warn(
      "[c-mcp-router] No MCP servers configured. Set MCP_SERVERS environment variable."
    );
    console.warn(
      '[c-mcp-router] Example: MCP_SERVERS=\'[{"name":"filesystem","type":"stdio","command":"npx","args":["-y","@modelcontextprotocol/server-filesystem","/tmp"],"healthCheckInterval":60000,"endpoint":"stdio://"}]\''
    );
  }

  createClient(config).catch((error) => {
    console.error("[c-mcp-router] Failed to start:", error);
    process.exit(1);
  });
}
