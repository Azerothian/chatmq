"use client";

import { useRouter, useParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { useConversations } from "@/hooks/useConversations";

import { ConversationItem } from "./ConversationItem";
import { NewConversationButton } from "./NewConversationButton";

/**
 * Skeleton loader for conversation list
 */
function ConversationListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

/**
 * List of user's conversations
 */
export function ConversationList() {
  const { conversations, isLoading, create } = useConversations();
  const router = useRouter();
  const params = useParams();
  const activeId = params?.id as string | undefined;
  const prevConversationsLength = useRef(conversations.length);

  // Navigate to new conversation when created
  useEffect(() => {
    if (conversations.length > prevConversationsLength.current) {
      // A new conversation was added, navigate to it
      const newestConversation = conversations[0]; // Assuming sorted by newest first
      if (newestConversation) {
        router.push(`/chat/${newestConversation._id}`);
      }
    }
    prevConversationsLength.current = conversations.length;
  }, [conversations, router]);

  const handleCreateConversation = () => {
    create();
  };

  const handleConversationClick = (conversationId: string) => {
    router.push(`/chat/${conversationId}`);
  };

  if (isLoading) {
    return <ConversationListSkeleton />;
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <NewConversationButton onClick={handleCreateConversation} />
      </div>
      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            <p>No conversations yet</p>
            <p className="text-sm mt-2">Click "New Chat" to start</p>
          </div>
        ) : (
          conversations.map((conversation) => (
            <ConversationItem
              key={conversation._id}
              conversation={conversation}
              isActive={conversation._id === activeId}
              onClick={() => handleConversationClick(conversation._id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
