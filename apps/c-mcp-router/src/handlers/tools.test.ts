import { describe, it, expect, vi, beforeEach } from "vitest";

import type { MCPRegistry } from "../mcp/registry.js";

import { setupToolHandlers } from "./tools.js";

describe("setupToolHandlers", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockSocket: any;
  let mockRegistry: MCPRegistry;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should setup handlers for all tools", () => {
    // Create async iterator for receiver
    const createAsyncIterator = () => ({
      [Symbol.asyncIterator]: async function* () {
        // Empty iterator - we just test that it's set up
      },
    });

    mockSocket = {
      receiver: vi.fn(() => createAsyncIterator()),
    };

    mockRegistry = {
      getAllTools: vi.fn().mockReturnValue([
        {
          name: "mcp.server1.tool1",
          tags: ["mcp", "server1"],
          permissions: ["mcp.execute"],
          description: "Tool 1",
        },
        {
          name: "mcp.server1.tool2",
          tags: ["mcp", "server1"],
          permissions: ["mcp.execute"],
          description: "Tool 2",
        },
      ]),
      executeTool: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "result" }],
      }),
    } as unknown as MCPRegistry;

    setupToolHandlers(mockSocket, mockRegistry);

    expect(mockSocket.receiver).toHaveBeenCalledWith("mcp.server1.tool1");
    expect(mockSocket.receiver).toHaveBeenCalledWith("mcp.server1.tool2");
    expect(mockSocket.receiver).toHaveBeenCalledTimes(2);
  });

  it("should handle zero tools", () => {
    mockSocket = {
      receiver: vi.fn(),
    };

    mockRegistry = {
      getAllTools: vi.fn().mockReturnValue([]),
    } as unknown as MCPRegistry;

    setupToolHandlers(mockSocket, mockRegistry);

    expect(mockSocket.receiver).not.toHaveBeenCalled();
  });
});
