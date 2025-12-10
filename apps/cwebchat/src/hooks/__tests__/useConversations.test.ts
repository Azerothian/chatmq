import { renderHook, waitFor } from "@testing-library/react";
import { useConversations } from "../useConversations";
import { useSocketQuery, useSocketMutation } from "@/lib/socket-query";
import { useQueryClient } from "@tanstack/react-query";

// Mock dependencies
jest.mock("@/lib/socket-query");
jest.mock("@tanstack/react-query");

const mockInvalidateQueries = jest.fn();
const mockMutate = jest.fn();

describe("useConversations", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useQueryClient as jest.Mock).mockReturnValue({
      invalidateQueries: mockInvalidateQueries,
    });
  });

  it("should return empty array when loading", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    expect(result.current.conversations).toEqual([]);
    expect(result.current.isLoading).toBe(true);
  });

  it("should return conversations when data is loaded", () => {
    const mockConversations = [
      {
        _id: "1",
        userId: "user1",
        title: "Test 1",
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: { mcpServersUsed: [], totalTokens: 0 },
        status: "active" as const,
      },
      {
        _id: "2",
        userId: "user1",
        title: "Test 2",
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: { mcpServersUsed: [], totalTokens: 0 },
        status: "active" as const,
      },
    ];

    (useSocketQuery as jest.Mock).mockReturnValue({
      data: { conversations: mockConversations },
      isLoading: false,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    expect(result.current.conversations).toEqual(mockConversations);
    expect(result.current.isLoading).toBe(false);
  });

  it("should call socket query with correct parameters", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    renderHook(() => useConversations());

    expect(useSocketQuery).toHaveBeenCalledWith(
      ["conversations"],
      "rpc",
      { method: "data.conversation.list", params: { status: "active" } }
    );
  });

  it("should create conversation with title", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: { conversations: [] },
      isLoading: false,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    result.current.create("My New Chat");

    expect(mockMutate).toHaveBeenCalledWith({
      method: "data.conversation.create",
      params: { title: "My New Chat" },
    });
  });

  it("should create conversation without title", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: { conversations: [] },
      isLoading: false,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    result.current.create();

    expect(mockMutate).toHaveBeenCalledWith({
      method: "data.conversation.create",
      params: { title: undefined },
    });
  });

  it("should update conversation title", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: { conversations: [] },
      isLoading: false,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    result.current.update("conv123", { title: "Updated Title" });

    expect(mockMutate).toHaveBeenCalledWith({
      method: "data.conversation.update",
      params: { conversationId: "conv123", title: "Updated Title" },
    });
  });

  it("should archive conversation", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: { conversations: [] },
      isLoading: false,
      error: null,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    result.current.archive("conv123");

    expect(mockMutate).toHaveBeenCalledWith({
      method: "data.conversation.update",
      params: { conversationId: "conv123", status: "archived" },
    });
  });

  it("should return mutation states", () => {
    (useSocketQuery as jest.Mock).mockReturnValue({
      data: { conversations: [] },
      isLoading: false,
      error: null,
    });

    (useSocketMutation as jest.Mock)
      .mockReturnValueOnce({ mutate: mockMutate, isPending: true }) // create mutation
      .mockReturnValueOnce({ mutate: mockMutate, isPending: false }); // update mutation

    const { result } = renderHook(() => useConversations());

    expect(result.current.isCreating).toBe(true);
    expect(result.current.isUpdating).toBe(false);
  });

  it("should handle error state", () => {
    const mockError = new Error("Connection failed");

    (useSocketQuery as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: mockError,
    });

    (useSocketMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });

    const { result } = renderHook(() => useConversations());

    expect(result.current.error).toBe(mockError);
    expect(result.current.conversations).toEqual([]);
  });
});
