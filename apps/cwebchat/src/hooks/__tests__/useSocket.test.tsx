import { renderHook } from "@testing-library/react";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";

import { useSocket } from "../useSocket";

describe("useSocket", () => {
  it("should return socket context value", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useSocket(), { wrapper });

    expect(result.current).toBe(mockContextValue);
  });

  it("should throw error when used outside SocketProvider", () => {
    // Suppress console.error for this test
    const consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    expect(() => {
      renderHook(() => useSocket());
    }).toThrow("useSocket must be used within a SocketProvider");

    consoleErrorSpy.mockRestore();
  });

  it("should provide access to socket", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockSocket = { id: "test-socket" } as any;
    const mockContextValue: SocketContextValue = {
      socket: mockSocket,
      isConnected: true,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useSocket(), { wrapper });

    expect(result.current.socket).toBe(mockSocket);
  });

  it("should provide access to isConnected", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: false,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useSocket(), { wrapper });

    expect(result.current.isConnected).toBe(false);
  });

  it("should provide access to invoke function", () => {
    const mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: mockInvoke,
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useSocket(), { wrapper });

    expect(result.current.invoke).toBe(mockInvoke);
  });
});
