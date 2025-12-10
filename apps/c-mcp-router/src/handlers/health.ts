import type { AGClientSocket } from "socketcluster-client";

import type { MCPRegistry } from "../mcp/registry.js";

/**
 * Setup health check handler
 */
export function setupHealthHandler(socket: AGClientSocket, registry: MCPRegistry): void {
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const request of (socket as any).receiver("mcp.router.health")) {
      try {
        const healthStatus = registry.getHealthStatus();
        const servers = registry.getServerNames();

        const health = {
          servers: servers.map((name) => ({
            name,
            healthy: healthStatus.get(name) || false,
          })),
          totalServers: servers.length,
          healthyServers: Array.from(healthStatus.values()).filter(Boolean).length,
        };

        request.end({
          success: true,
          data: health,
        });
      } catch (error) {
        console.error("[c-mcp-router] Error handling health check:", error);
        request.error(formatError(error));
      }
    }
  })();
}

/**
 * Format error for client response
 */
function formatError(error: unknown): { code: string; message: string } {
  if (error instanceof Error) {
    return {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      code: (error as any).code || "HEALTH_ERROR",
      message: error.message,
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: String(error),
  };
}
