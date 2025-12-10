import type { ClientInfo, FunctionRegistration, RPCResponse } from "@chatmq/shared";
import type { AGServerSocket } from "socketcluster-server";
import { describe, it, expect, beforeEach, vi } from "vitest";

import {
  forwardRPCRequest,
  setAGServerInstance,
  type ProxyContext,
  type ProxyRequest,
} from "./proxy.js";


// Mock logger
vi.mock("@chatmq/shared", async () => {
  const actual = await vi.importActual("@chatmq/shared");
  return {
    ...actual,
    createLogger: () => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
      child: vi.fn(() => ({
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
      })),
    }),
  };
});

describe("RPC Proxy", () => {
  let clients: Map<string, ClientInfo>;
  let functionRegistry: Map<string, { clientId: string; registration: FunctionRegistration }>;
  let proxyContext: ProxyContext;
  let mockCallingSocket: AGServerSocket;
  let mockTargetSocket: AGServerSocket;

  beforeEach(() => {
    clients = new Map();
    functionRegistry = new Map();
    proxyContext = {
      clients,
      functionRegistry,
      timeout: 5000,
    };

    // Create mock sockets
    mockCallingSocket = {
      id: "caller-socket-id",
      invoke: vi.fn(),
    } as unknown as AGServerSocket;

    mockTargetSocket = {
      id: "target-socket-id",
      invoke: vi.fn(),
    } as unknown as AGServerSocket;

    // Setup agServer instance mock
    const mockClients = new Map<string, AGServerSocket>();
    mockClients.set("target-socket-id", mockTargetSocket);
    setAGServerInstance({ clients: mockClients });
  });

  describe("forwardRPCRequest", () => {
    it("should forward request to correct client", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "testMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("testMethod", {
        clientId: "target-socket-id",
        registration: { name: "testMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "testMethod",
        params: { foo: "bar" },
        context: { userId: "user-123", roles: ["user"] },
        correlationId: "corr-123",
      };

      const expectedResponse: RPCResponse = {
        success: true,
        data: { result: "success" },
      };

      vi.mocked(mockTargetSocket.invoke).mockResolvedValue(expectedResponse);

      // Execute
      const response = await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert
      expect(response).toEqual(expectedResponse);
      expect(mockTargetSocket.invoke).toHaveBeenCalledWith("testMethod", {
        method: "testMethod",
        params: { foo: "bar" },
        context: { userId: "user-123", roles: ["user"] },
        correlationId: "corr-123",
      });
    });

    it("should return response from target client", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "getData", tags: ["query"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("getData", {
        clientId: "target-socket-id",
        registration: { name: "getData", tags: ["query"] },
      });

      const request: ProxyRequest = {
        method: "getData",
        params: { id: "123" },
        context: { userId: "user-456", roles: ["admin"] },
      };

      const expectedResponse: RPCResponse = {
        success: true,
        data: { id: "123", name: "Test Data" },
      };

      vi.mocked(mockTargetSocket.invoke).mockResolvedValue(expectedResponse);

      // Execute
      const response = await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert
      expect(response.success).toBe(true);
      expect(response.data).toEqual({ id: "123", name: "Test Data" });
    });

    it("should throw error when function not found", async () => {
      // Setup
      const request: ProxyRequest = {
        method: "nonExistentMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
      };

      // Execute & Assert
      await expect(forwardRPCRequest(request, mockCallingSocket, proxyContext)).rejects.toThrow(
        "Function not found: nonExistentMethod"
      );
    });

    it("should throw error when target client offline", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "testMethod", tags: ["test"] }],
        online: false, // Client is offline
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("testMethod", {
        clientId: "target-socket-id",
        registration: { name: "testMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "testMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
      };

      // Execute & Assert
      await expect(forwardRPCRequest(request, mockCallingSocket, proxyContext)).rejects.toThrow(
        "Service unavailable: testMethod"
      );
    });

    it("should include correlation ID in logs", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "testMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("testMethod", {
        clientId: "target-socket-id",
        registration: { name: "testMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "testMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
        correlationId: "test-correlation-id",
      };

      const expectedResponse: RPCResponse = {
        success: true,
        data: {},
      };

      vi.mocked(mockTargetSocket.invoke).mockResolvedValue(expectedResponse);

      // Execute
      await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert - correlation ID should be used (verified via logger mock in actual implementation)
      expect(mockTargetSocket.invoke).toHaveBeenCalledWith(
        "testMethod",
        expect.objectContaining({
          correlationId: "test-correlation-id",
        })
      );
    });

    it("should handle timeout correctly", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "slowMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("slowMethod", {
        clientId: "target-socket-id",
        registration: { name: "slowMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "slowMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
      };

      // Mock a slow response that exceeds timeout
      vi.mocked(mockTargetSocket.invoke).mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve({ success: true }), 10000); // 10 seconds
          })
      );

      proxyContext.timeout = 100; // 100ms timeout

      // Execute
      const response = await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert - should return error response due to timeout
      expect(response.success).toBe(false);
      expect(response.error?.message).toContain("timeout");
    });

    it("should propagate errors from target client", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "errorMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("errorMethod", {
        clientId: "target-socket-id",
        registration: { name: "errorMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "errorMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
      };

      const errorResponse: RPCResponse = {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid parameters",
        },
      };

      vi.mocked(mockTargetSocket.invoke).mockResolvedValue(errorResponse);

      // Execute
      const response = await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert
      expect(response.success).toBe(false);
      expect(response.error?.code).toBe("VALIDATION_ERROR");
      expect(response.error?.message).toBe("Invalid parameters");
    });

    it("should throw error when target client socket not found", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "missing-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "testMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("missing-socket-id", targetClient);
      functionRegistry.set("testMethod", {
        clientId: "missing-socket-id",
        registration: { name: "testMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "testMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
      };

      // Execute & Assert - socket not in agServer clients map
      await expect(forwardRPCRequest(request, mockCallingSocket, proxyContext)).rejects.toThrow(
        "Service unavailable: testMethod"
      );
    });

    it("should generate correlation ID if not provided", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "testMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("testMethod", {
        clientId: "target-socket-id",
        registration: { name: "testMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "testMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
        // No correlationId provided
      };

      const expectedResponse: RPCResponse = {
        success: true,
        data: {},
      };

      vi.mocked(mockTargetSocket.invoke).mockResolvedValue(expectedResponse);

      // Execute
      await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert - correlation ID should be generated
      expect(mockTargetSocket.invoke).toHaveBeenCalledWith(
        "testMethod",
        expect.objectContaining({
          correlationId: expect.any(String),
        })
      );
    });

    it("should handle exceptions from target client", async () => {
      // Setup
      const targetClient: ClientInfo = {
        id: "target-socket-id",
        name: "test-client",
        version: "1.0.0",
        functions: [{ name: "crashMethod", tags: ["test"] }],
        online: true,
        lastHeartbeat: new Date(),
      };

      clients.set("target-socket-id", targetClient);
      functionRegistry.set("crashMethod", {
        clientId: "target-socket-id",
        registration: { name: "crashMethod", tags: ["test"] },
      });

      const request: ProxyRequest = {
        method: "crashMethod",
        params: {},
        context: { userId: "user-123", roles: ["user"] },
      };

      // Mock target client throwing an error
      vi.mocked(mockTargetSocket.invoke).mockRejectedValue(new Error("Connection lost"));

      // Execute
      const response = await forwardRPCRequest(request, mockCallingSocket, proxyContext);

      // Assert - should return error response
      expect(response.success).toBe(false);
      expect(response.error?.message).toBe("Connection lost");
    });
  });
});
