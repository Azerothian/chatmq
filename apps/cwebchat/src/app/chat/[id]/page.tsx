"use client";

import { use } from "react";

import { MessageInput } from "@/components/chat/MessageInput";
import { MessageList } from "@/components/chat/MessageList";
import { useChat } from "@/hooks/useChat";
import { useMessages } from "@/hooks/useMessages";

/**
 * Individual conversation page
 */
export default function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { messages, isLoading } = useMessages(id);
  const { sendMessage, streamingMessage, tokensPerSecond, isStreaming } =
    useChat(id);

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="border-b border-gray-200 px-4 py-3">
        <h1 className="text-lg font-semibold text-gray-900">Conversation</h1>
        <p className="text-sm text-gray-500">ID: {id}</p>
      </div>
      <MessageList
        messages={messages}
        isLoading={isLoading}
        streamingMessage={streamingMessage}
        tokensPerSecond={tokensPerSecond}
        isStreaming={isStreaming}
      />
      <MessageInput onSend={sendMessage} disabled={isStreaming} />
    </div>
  );
}
