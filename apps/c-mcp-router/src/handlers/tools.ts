import type { AGClientSocket } from "socketcluster-client";

import type { MCPRegistry } from "../mcp/registry.js";

/**
 * Setup tool execution handlers for all MCP tools
 */
export function setupToolHandlers(socket: AGClientSocket, registry: MCPRegistry): void {
  const tools = registry.getAllTools();

  console.warn(`[c-mcp-router] Setting up handlers for ${tools.length} MCP tools`);

  // Set up a receiver for each tool
  for (const tool of tools) {
    (async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for await (const request of (socket as any).receiver(tool.name)) {
        try {
          console.warn(`[c-mcp-router] Executing tool: ${tool.name}`);

          const params = (request.data?.params || request.data) as Record<string, unknown>;

          const result = await registry.executeTool(tool.name, params);

          // Format the response
          const response = {
            success: true,
            data: result,
          };

          request.end(response);
        } catch (error) {
          console.error(`[c-mcp-router] Error executing tool ${tool.name}:`, error);
          request.error(formatError(error));
        }
      }
    })();
  }
}

/**
 * Format error for client response
 */
function formatError(error: unknown): { code: string; message: string } {
  if (error instanceof Error) {
    return {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      code: (error as any).code || "MCP_ERROR",
      message: error.message,
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: String(error),
  };
}
