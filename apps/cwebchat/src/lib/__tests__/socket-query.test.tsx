import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import React from "react";

import { SocketContext, type SocketContextValue } from "../socket-context";
import { useSocketQuery, useSocketMutation } from "../socket-query";

describe("useSocketQuery", () => {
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
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </SocketContext.Provider>
  );

  it("should fetch data via socket when connected", async () => {
    const testData = { id: 1, name: "Test" };
    mockInvoke.mockResolvedValue(testData);

    const { result } = renderHook(
      () => useSocketQuery(["test"], "test-event", { param: "value" }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(mockInvoke).toHaveBeenCalledWith("test-event", { param: "value" });
    expect(result.current.data).toEqual(testData);
  });

  it("should not fetch when socket is not connected", () => {
    mockContextValue.isConnected = false;

    const { result } = renderHook(
      () => useSocketQuery(["test"], "test-event"),
      { wrapper }
    );

    expect(result.current.isPending).toBe(true);
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it("should handle errors from socket", async () => {
    const error = new Error("Socket error");
    mockInvoke.mockRejectedValue(error);

    const { result } = renderHook(
      () => useSocketQuery(["test"], "test-event"),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toEqual(error);
  });

  it("should support additional query options", async () => {
    const testData = { id: 1, name: "Test" };
    mockInvoke.mockResolvedValue(testData);

    const { result } = renderHook(
      () =>
        useSocketQuery(["test"], "test-event", undefined, {
          staleTime: 0,
        }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(testData);
  });

  it("should refetch when query is invalidated", async () => {
    const testData1 = { id: 1, name: "Test 1" };
    const testData2 = { id: 2, name: "Test 2" };
    mockInvoke.mockResolvedValueOnce(testData1).mockResolvedValueOnce(testData2);

    const { result } = renderHook(
      () => useSocketQuery(["test"], "test-event"),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(testData1);

    // Invalidate and refetch
    await queryClient.invalidateQueries({ queryKey: ["test"] });

    await waitFor(() => {
      expect(result.current.data).toEqual(testData2);
    });

    expect(mockInvoke).toHaveBeenCalledTimes(2);
  });
});

describe("useSocketMutation", () => {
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
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </SocketContext.Provider>
  );

  it("should send data via socket", async () => {
    const responseData = { success: true, id: 1 };
    mockInvoke.mockResolvedValue(responseData);

    const { result } = renderHook(
      () => useSocketMutation("create-item"),
      { wrapper }
    );

    result.current.mutate({ name: "New Item" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(mockInvoke).toHaveBeenCalledWith("create-item", {
      name: "New Item",
    });
    expect(result.current.data).toEqual(responseData);
  });

  it("should handle mutation errors", async () => {
    const error = new Error("Mutation failed");
    mockInvoke.mockRejectedValue(error);

    const { result } = renderHook(
      () => useSocketMutation("create-item"),
      { wrapper }
    );

    result.current.mutate({ name: "New Item" });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toEqual(error);
  });

  it("should support mutation options", async () => {
    const responseData = { success: true, id: 1 };
    mockInvoke.mockResolvedValue(responseData);

    const onSuccess = jest.fn();
    const onError = jest.fn();

    const { result } = renderHook(
      () =>
        useSocketMutation("create-item", {
          onSuccess,
          onError,
        }),
      { wrapper }
    );

    result.current.mutate({ name: "New Item" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(result.current.data).toEqual(responseData);
  });

  it("should support mutateAsync", async () => {
    const responseData = { success: true, id: 1 };
    mockInvoke.mockResolvedValue(responseData);

    const { result } = renderHook(
      () => useSocketMutation("create-item"),
      { wrapper }
    );

    const data = await result.current.mutateAsync({ name: "New Item" });

    expect(mockInvoke).toHaveBeenCalledWith("create-item", {
      name: "New Item",
    });
    expect(data).toEqual(responseData);
  });

  it("should reset mutation state", async () => {
    const responseData = { success: true, id: 1 };
    mockInvoke.mockResolvedValue(responseData);

    const { result } = renderHook(
      () => useSocketMutation("create-item"),
      { wrapper }
    );

    result.current.mutate({ name: "New Item" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    result.current.reset();

    await waitFor(() => {
      expect(result.current.isIdle).toBe(true);
    });

    expect(result.current.data).toBeUndefined();
  });
});
