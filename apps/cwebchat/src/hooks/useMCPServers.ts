"use client";

import { useSocketQuery } from "@/lib/socket-query";

/**
 * MCP server information
 */
export interface MCPServer {
  name: string;
  tags: string[];
  permissions: string[];
}

/**
 * Response from MCP servers discovery
 */
export interface MCPServersResponse {
  functions: MCPServer[];
}

/**
 * Hook to fetch available MCP servers
 * @returns List of MCP servers and loading state
 */
export function useMCPServers() {
  const { data, isLoading } = useSocketQuery<MCPServersResponse>(
    ["mcp-servers"],
    "rpc",
    { method: "discover", params: { tags: ["mcp"] } }
  );

  return {
    servers: data?.functions ?? [],
    isLoading,
  };
}
