"use client";

import type { Message } from "@chatmq/shared";
import { useQueryClient } from "@tanstack/react-query";

import { useSocketQuery, useSocketMutation } from "@/lib/socket-query";

interface MessagesResponse {
  messages: Message[];
}

interface AddMessageParams {
  method: string;
  params: {
    conversationId: string;
    role: "user" | "assistant" | "system" | "tool";
    content: string;
    tokens?: number;
  };
}

/**
 * Hook to manage messages for a conversation
 * @param conversationId - The conversation ID
 * @returns Messages data and operations
 */
export function useMessages(conversationId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useSocketQuery<MessagesResponse>(
    ["messages", conversationId],
    "rpc",
    { method: "data.message.list", params: { conversationId } }
  );

  const addMessage = useSocketMutation<Message, AddMessageParams>("rpc", {
    onMutate: async (newMessage) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ["messages", conversationId] });
      const previous = queryClient.getQueryData(["messages", conversationId]);

      queryClient.setQueryData<MessagesResponse>(
        ["messages", conversationId],
        (old) => {
          if (!old) return { messages: [] };
          return {
            ...old,
            messages: [
              ...old.messages,
              {
                ...newMessage.params,
                _id: "temp-" + Date.now(),
                timestamp: new Date(),
              } as Message,
            ],
          };
        }
      );

      return { previous };
    },
    onError: (err, variables, context) => {
      if (context && typeof context === "object" && "previous" in context) {
        queryClient.setQueryData(
          ["messages", conversationId],
          (context as { previous: unknown }).previous
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
    },
  });

  return {
    messages: data?.messages ?? [],
    isLoading,
    error,
    addMessage: addMessage.mutate,
    isAddingMessage: addMessage.isPending,
  };
}
