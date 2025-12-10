import { describe, it, expect, vi, beforeEach } from "vitest";

import type { MCPRegistry } from "../mcp/registry.js";

import { setupHealthHandler } from "./health.js";

describe("setupHealthHandler", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockSocket: any;
  let mockRegistry: MCPRegistry;

  beforeEach(() => {
    // Create mock socket
    mockSocket = {
      receiver: vi.fn().mockReturnValue([]),
    };

    // Create mock registry
    mockRegistry = {
      getHealthStatus: vi.fn().mockReturnValue(
        new Map([
          ["server1", true],
          ["server2", false],
        ])
      ),
      getServerNames: vi.fn().mockReturnValue(["server1", "server2"]),
    } as unknown as MCPRegistry;
  });

  it("should setup health handler", () => {
    setupHealthHandler(mockSocket, mockRegistry);

    expect(mockSocket.receiver).toHaveBeenCalledWith("mcp.router.health");
    expect(mockSocket.receiver).toHaveBeenCalledTimes(1);
  });
});
