"use client";

import type { Conversation } from "@chatmq/shared";
import { useQueryClient } from "@tanstack/react-query";

import { useSocketQuery, useSocketMutation } from "@/lib/socket-query";

interface ConversationsResponse {
  conversations: Conversation[];
}

interface CreateConversationParams {
  method: string;
  params: {
    title?: string;
  };
}

interface UpdateConversationParams {
  method: string;
  params: {
    conversationId: string;
    title?: string;
    status?: "active" | "archived";
  };
}

/**
 * Hook to manage conversations
 */
export function useConversations() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useSocketQuery<ConversationsResponse>(
    ["conversations"],
    "rpc",
    { method: "data.conversation.list", params: { status: "active" } }
  );

  const createMutation = useSocketMutation<Conversation, CreateConversationParams>(
    "rpc",
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
      },
    }
  );

  const updateMutation = useSocketMutation<Conversation, UpdateConversationParams>(
    "rpc",
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
      },
    }
  );

  return {
    conversations: data?.conversations ?? [],
    isLoading,
    error,
    create: (title?: string) =>
      createMutation.mutate({
        method: "data.conversation.create",
        params: { title },
      }),
    update: (conversationId: string, updates: { title?: string; status?: "active" | "archived" }) =>
      updateMutation.mutate({
        method: "data.conversation.update",
        params: { conversationId, ...updates },
      }),
    archive: (conversationId: string) =>
      updateMutation.mutate({
        method: "data.conversation.update",
        params: { conversationId, status: "archived" },
      }),
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
  };
}
