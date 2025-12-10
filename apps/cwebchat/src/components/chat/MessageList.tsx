"use client";

import type { Message as MessageType } from "@chatmq/shared";
import React, { useEffect, useRef } from "react";

import { Message } from "./Message";
import { StreamingMessage } from "./StreamingMessage";

interface MessageListProps {
  messages: MessageType[];
  isLoading?: boolean;
  streamingMessage?: string;
  tokensPerSecond?: number;
  isStreaming?: boolean;
}

/**
 * Component to display a list of messages with auto-scroll
 */
export function MessageList({
  messages,
  isLoading = false,
  streamingMessage = "",
  tokensPerSecond = 0,
  isStreaming = false,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive or streaming updates
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingMessage]);

  if (isLoading) {
    return (
      <div
        className="flex-1 flex items-center justify-center"
        data-testid="message-list-loading"
      >
        <div className="text-gray-500">Loading messages...</div>
      </div>
    );
  }

  if (!isLoading && messages.length === 0 && !isStreaming) {
    return (
      <div
        className="flex-1 flex items-center justify-center"
        data-testid="message-list-empty"
      >
        <div className="text-center text-gray-500">
          <p className="text-lg mb-2">No messages yet</p>
          <p className="text-sm">Start a conversation by sending a message</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto px-4 py-6"
      data-testid="message-list"
    >
      {messages.map((message) => (
        <Message key={message._id} message={message} />
      ))}
      {isStreaming && (
        <StreamingMessage
          content={streamingMessage}
          tokensPerSecond={tokensPerSecond}
        />
      )}
    </div>
  );
}
