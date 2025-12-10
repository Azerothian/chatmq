import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import React from "react";

import { SocketContext, type SocketContextValue } from "@/lib/socket-context";
import { useMessages } from "../useMessages";

describe("useMessages", () => {
  let queryClient: QueryClient;
  let mockInvoke: jest.Mock;
  let mockContextValue: SocketContextValue;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    mockInvoke = jest.fn();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockContextValue = {
      socket: {} as any,
      isConnected: true,
      invoke: mockInvoke,
    };
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SocketContext.Provider value={mockContextValue}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SocketContext.Provider>
  );

  it("should fetch messages for a conversation", async () => {
    const mockMessages = {
      messages: [
        {
          _id: "1",
          conversationId: "conv-1",
          role: "user" as const,
          content: "Hello",
          timestamp: new Date(),
        },
        {
          _id: "2",
          conversationId: "conv-1",
          role: "assistant" as const,
          content: "Hi there!",
          timestamp: new Date(),
        },
      ],
    };
    mockInvoke.mockResolvedValue(mockMessages);

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockInvoke).toHaveBeenCalledWith("rpc", {
      method: "data.message.list",
      params: { conversationId: "conv-1" },
    });
    expect(result.current.messages).toEqual(mockMessages.messages);
  });

  it("should return empty array when no messages", async () => {
    mockInvoke.mockResolvedValue({ messages: [] });

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.messages).toEqual([]);
  });

  it("should add message with optimistic update", async () => {
    // First, populate with existing messages
    const existingMessages = {
      messages: [
        {
          _id: "1",
          conversationId: "conv-1",
          role: "user" as const,
          content: "Hello",
          timestamp: new Date(),
        },
      ],
    };
    mockInvoke.mockResolvedValueOnce(existingMessages);

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.messages).toHaveLength(1);

    // Now add a new message
    const newMessageResponse = {
      _id: "2",
      conversationId: "conv-1",
      role: "assistant" as const,
      content: "Hi!",
      timestamp: new Date(),
    };
    mockInvoke.mockResolvedValueOnce(newMessageResponse);

    result.current.addMessage({
      method: "data.message.create",
      params: {
        conversationId: "conv-1",
        role: "assistant",
        content: "Hi!",
      },
    });

    // Should immediately show optimistic update
    await waitFor(() => {
      expect(result.current.messages.length).toBeGreaterThan(1);
    });
  });

  it("should handle error when adding message", async () => {
    const existingMessages = {
      messages: [
        {
          _id: "1",
          conversationId: "conv-1",
          role: "user" as const,
          content: "Hello",
          timestamp: new Date(),
        },
      ],
    };
    mockInvoke.mockResolvedValueOnce(existingMessages);

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const originalLength = result.current.messages.length;

    // Simulate error
    mockInvoke.mockRejectedValueOnce(new Error("Failed to add message"));

    result.current.addMessage({
      method: "data.message.create",
      params: {
        conversationId: "conv-1",
        role: "user",
        content: "New message",
      },
    });

    // Should roll back on error
    await waitFor(() => {
      expect(result.current.messages.length).toBe(originalLength);
    });
  });

  it("should handle loading state", () => {
    mockInvoke.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 1000))
    );

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.messages).toEqual([]);
  });

  it("should not fetch when socket is not connected", () => {
    mockContextValue.isConnected = false;

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    expect(mockInvoke).not.toHaveBeenCalled();
    expect(result.current.messages).toEqual([]);
  });

  it("should track adding message state", async () => {
    mockInvoke.mockResolvedValue({ messages: [] });

    const { result } = renderHook(() => useMessages("conv-1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAddingMessage).toBe(false);

    mockInvoke.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 1000))
    );

    result.current.addMessage({
      method: "data.message.create",
      params: {
        conversationId: "conv-1",
        role: "user",
        content: "Test",
      },
    });

    await waitFor(() => {
      expect(result.current.isAddingMessage).toBe(true);
    });
  });
});
