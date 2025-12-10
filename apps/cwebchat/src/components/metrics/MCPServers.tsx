"use client";

import { useMCPServers } from "@/hooks/useMCPServers";

/**
 * MCPServers component displays available MCP servers
 */
export function MCPServers() {
  const { servers, isLoading } = useMCPServers();

  if (isLoading) {
    return (
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h3 className="text-sm font-medium text-gray-700 mb-3">MCP Servers</h3>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border">
      <h3 className="text-sm font-medium text-gray-700 mb-3">MCP Servers</h3>
      {servers.length === 0 ? (
        <p className="text-sm text-gray-500">No MCP servers available</p>
      ) : (
        <div className="space-y-2">
          {servers.map((server) => (
            <div
              key={server.name}
              className="flex items-center space-x-2 text-sm"
            >
              <span
                className="w-2 h-2 rounded-full bg-green-500"
                title="Online"
              />
              <span className="font-medium text-gray-700">{server.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
