/**
 * MCP Server configuration
 */
export interface MCPServerConfig {
  name: string;
  endpoint: string; // stdio:// or http://
  type: "stdio" | "http";
  command?: string; // For stdio servers
  args?: string[];
  healthCheckInterval: number;
}

/**
 * MCP Router configuration
 */
export interface MCPRouterConfig {
  cservHost: string;
  cservPort: number;
  servers: MCPServerConfig[];
  metricsPort: number;
}

/**
 * MCP Tool definition (from MCP SDK)
 */
export interface MCPTool {
  name: string;
  description?: string;
  inputSchema: {
    type: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
}

/**
 * MCP Tool call result
 */
export interface MCPToolResult {
  content: Array<{
    type: string;
    text?: string;
    [key: string]: unknown;
  }>;
  isError?: boolean;
}
