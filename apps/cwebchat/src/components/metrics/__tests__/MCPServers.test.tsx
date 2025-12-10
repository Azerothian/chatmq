import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";

import { MCPServers } from "../MCPServers";

describe("MCPServers", () => {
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

  it("should show loading state", () => {
    const mockInvoke = jest.fn(() => new Promise(() => {}));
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

    render(<MCPServers />, { wrapper });

    expect(screen.getByText("MCP Servers")).toBeInTheDocument();
    // Check for loading skeleton
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("should render no servers message when empty", async () => {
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

    render(<MCPServers />, { wrapper });

    expect(
      await screen.findByText("No MCP servers available")
    ).toBeInTheDocument();
  });

  it("should render list of MCP servers", async () => {
    const mockServers = [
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

    render(<MCPServers />, { wrapper });

    expect(await screen.findByText("mcp-server-1")).toBeInTheDocument();
    expect(await screen.findByText("mcp-server-2")).toBeInTheDocument();
  });

  it("should show online status indicator for each server", async () => {
    const mockServers = [
      { name: "mcp-server-1", tags: ["mcp"], permissions: ["read"] },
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

    const { container } = render(<MCPServers />, { wrapper });

    await screen.findByText("mcp-server-1");

    const statusIndicator = container.querySelector(".bg-green-500");
    expect(statusIndicator).toBeInTheDocument();
  });
});
