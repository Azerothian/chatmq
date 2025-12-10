import { renderHook, waitFor } from "@testing-library/react";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";

import { useMetrics, type LLMMetrics } from "../useMetrics";

describe("useMetrics", () => {
  it("should return null when no metrics data is available", () => {
    const mockSocket = {
      on: jest.fn(),
      off: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useMetrics(), { wrapper });

    expect(result.current).toBeNull();
  });

  it("should subscribe to metrics channel on mount", () => {
    const mockSocket = {
      on: jest.fn(),
      off: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    renderHook(() => useMetrics(), { wrapper });

    expect(mockSocket.on).toHaveBeenCalledWith(
      "metrics",
      expect.any(Function)
    );
  });

  it("should update metrics when receiving data", async () => {
    let metricsHandler: (data: LLMMetrics) => void;

    const mockSocket = {
      on: jest.fn((event, handler) => {
        if (event === "metrics") {
          metricsHandler = handler;
        }
      }),
      off: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useMetrics(), { wrapper });

    const testMetrics: LLMMetrics = {
      queueDepth: 5,
      activeJobs: 2,
      tokensPerSecond: 150.5,
      requestLatencyP50: 200,
      requestLatencyP99: 500,
      errorRate: 0.01,
    };

    // Trigger metrics update
    metricsHandler!(testMetrics);

    await waitFor(() => {
      expect(result.current).toEqual(testMetrics);
    });
  });

  it("should unsubscribe from metrics channel on unmount", () => {
    const mockSocket = {
      on: jest.fn(),
      off: jest.fn(),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockContextValue: SocketContextValue = {
      socket: mockSocket as any,
      isConnected: true,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { unmount } = renderHook(() => useMetrics(), { wrapper });

    unmount();

    expect(mockSocket.off).toHaveBeenCalledWith(
      "metrics",
      expect.any(Function)
    );
  });

  it("should not subscribe when socket is null", () => {
    const mockContextValue: SocketContextValue = {
      socket: null,
      isConnected: false,
      invoke: jest.fn(),
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SocketContext.Provider value={mockContextValue}>
        {children}
      </SocketContext.Provider>
    );

    const { result } = renderHook(() => useMetrics(), { wrapper });

    expect(result.current).toBeNull();
  });
});
