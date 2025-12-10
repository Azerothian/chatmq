import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";

import { useMCPServers, type MCPServer } from "../useMCPServers";

describe("useMCPServers", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it("should return empty servers array when loading", () => {
    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: false,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useMCPServers(), { wrapper });

    expect(result.current.servers).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("should fetch and return MCP servers", async () => {
    const mockServers: MCPServer[] = [
      { name: "mcp-server-1", tags: ["mcp"], permissions: ["read"] },
      { name: "mcp-server-2", tags: ["mcp"], permissions: ["write"] },
    ];

    const mockInvoke = jest
      .fn()
      .mockResolvedValue({ functions: mockServers });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useMCPServers(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.servers).toEqual(mockServers);
    expect(mockInvoke).toHaveBeenCalledWith("rpc", {
      method: "discover",
      params: { tags: ["mcp"] },
    });
  });

  it("should handle empty response", async () => {
    const mockInvoke = jest.fn().mockResolvedValue({ functions: [] });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useMCPServers(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.servers).toEqual([]);
  });

  it("should handle undefined functions in response", async () => {
    const mockInvoke = jest.fn().mockResolvedValue({});

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <SocketContext.Provider value={mockContextValue}>
          {children}
        </SocketContext.Provider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useMCPServers(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.servers).toEqual([]);
  });
});
