import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import React from "react";
import type { Socket } from "socket.io-client";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";
import { useChat } from "../useChat";

// Mock useMessages
jest.mock("../useMessages", () => ({
  useMessages: () => ({
    messages: [],
    isLoading: false,
    error: null,
    addMessage: jest.fn(),
    isAddingMessage: false,
  }),
}));

describe("useChat", () => {
  let queryClient: QueryClient;
  let mockSocket: Partial<Socket>;
  let mockInvoke: jest.Mock;
  let mockContextValue: SocketContextValue;
  let mockOn: jest.Mock;
  let mockOff: jest.Mock;
  let mockEmitWithAck: jest.Mock;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    mockOn = jest.fn();
    mockOff = jest.fn();
    mockEmitWithAck = jest.fn();
    mockInvoke = jest.fn();

    mockSocket = {
      on: mockOn,
      off: mockOff,
      emitWithAck: mockEmitWithAck,
    };

    mockContextValue = {
      socket: mockSocket as Socket,
      isConnected: true,
      invoke: mockInvoke,
    };

    // Mock crypto.randomUUID
    Object.defineProperty(global, "crypto", {
      value: {
        randomUUID: jest.fn(() => "test-uuid-123"),
      },
      writable: true,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SocketContext.Provider value={mockContextValue}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SocketContext.Provider>
  );

  it("should initialize with default state", () => {
    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    expect(result.current.streamingMessage).toBe("");
    expect(result.current.tokensPerSecond).toBe(0);
    expect(result.current.isStreaming).toBe(false);
  });

  it("should send message and start streaming", async () => {
    mockEmitWithAck.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    expect(mockEmitWithAck).toHaveBeenCalledWith("rpc", {
      method: "chat.completions",
      params: {
        conversationId: "conv-1",
        message: "Hello",
        requestId: "test-uuid-123",
        stream: true,
      },
    });

    expect(mockOn).toHaveBeenCalledWith(
      "stream:test-uuid-123",
      expect.any(Function)
    );

    await waitFor(() => {
      expect(result.current.isStreaming).toBe(true);
    });
  });

  it("should handle streaming tokens", async () => {
    mockEmitWithAck.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    // Get the stream event handler
    const streamHandler = mockOn.mock.calls[0][1];

    // Simulate token events
    streamHandler({ type: "token", data: { content: "Hello" } });
    streamHandler({ type: "token", data: { content: " there" } });

    await waitFor(() => {
      expect(result.current.streamingMessage).toBe("Hello there");
    });
  });

  it("should handle complete event", async () => {
    mockEmitWithAck.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    const streamHandler = mockOn.mock.calls[0][1];

    // Simulate token events
    streamHandler({ type: "token", data: { content: "Response" } });

    // Simulate complete event
    await waitFor(() => {
      streamHandler({
        type: "complete",
        data: {
          tokensPerSecond: 42.5,
          response: { usage: { completion_tokens: 10 } },
        },
      });
    });

    await waitFor(() => {
      expect(result.current.isStreaming).toBe(false);
      expect(result.current.tokensPerSecond).toBe(42.5);
    });

    expect(mockOff).toHaveBeenCalledWith("stream:test-uuid-123");
  });

  it("should handle error event", async () => {
    const consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockEmitWithAck.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    const streamHandler = mockOn.mock.calls[0][1];

    // Simulate error event
    streamHandler({
      type: "error",
      data: { error: "Something went wrong" },
    });

    await waitFor(() => {
      expect(result.current.isStreaming).toBe(false);
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "Streaming error:",
      "Something went wrong"
    );
    expect(mockOff).toHaveBeenCalledWith("stream:test-uuid-123");

    consoleErrorSpy.mockRestore();
  });

  it("should not send empty messages", async () => {
    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("");
    await result.current.sendMessage("   ");

    expect(mockEmitWithAck).not.toHaveBeenCalled();
  });

  it("should not send when socket is null", async () => {
    mockContextValue.socket = null;

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    expect(mockEmitWithAck).not.toHaveBeenCalled();
  });

  it("should handle emit error", async () => {
    const consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockEmitWithAck.mockRejectedValue(new Error("Connection failed"));

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    await waitFor(() => {
      expect(result.current.isStreaming).toBe(false);
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "Error sending message:",
      expect.any(Error)
    );

    consoleErrorSpy.mockRestore();
  });

  it("should clean up event listener on unmount", async () => {
    const { result, unmount } = renderHook(() => useChat("conv-1"), {
      wrapper,
    });

    mockEmitWithAck.mockResolvedValue({ success: true });

    await result.current.sendMessage("Hello");

    await waitFor(() => {
      expect(mockOn).toHaveBeenCalled();
    });

    unmount();

    expect(mockOff).toHaveBeenCalledWith("stream:test-uuid-123");
  });

  it("should handle tool call events", async () => {
    // Set NODE_ENV to development to trigger console.log
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";

    const consoleLogSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    mockEmitWithAck.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useChat("conv-1"), { wrapper });

    await result.current.sendMessage("Hello");

    const streamHandler = mockOn.mock.calls[0][1];

    // Simulate tool call event
    streamHandler({
      type: "toolCall",
      data: {
        toolCall: {
          id: "tool-1",
          name: "search",
          arguments: { query: "test" },
        },
      },
    });

    expect(consoleLogSpy).toHaveBeenCalledWith("Tool call:", {
      id: "tool-1",
      name: "search",
      arguments: { query: "test" },
    });

    consoleLogSpy.mockRestore();
    process.env.NODE_ENV = originalEnv;
  });
});
