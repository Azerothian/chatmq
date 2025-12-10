"use client";

import { useCallback, useEffect, useState } from "react";

import { useMessages } from "@/hooks/useMessages";
import { useSocket } from "@/hooks/useSocket";

interface StreamEvent {
  type: "token" | "complete" | "error" | "toolCall";
  data: {
    content?: string;
    tokensPerSecond?: number;
    response?: {
      usage?: {
        completion_tokens?: number;
      };
    };
    error?: string;
    toolCall?: {
      id: string;
      name: string;
      arguments: Record<string, unknown>;
    };
    toolResult?: {
      toolCallId: string;
      content: string;
      isError?: boolean;
    };
  };
}

/**
 * Hook to manage chat functionality with streaming support
 * @param conversationId - The conversation ID
 * @returns Chat operations and streaming state
 */
export function useChat(conversationId: string) {
  const { socket } = useSocket();
  const { addMessage } = useMessages(conversationId);
  const [streamingMessage, setStreamingMessage] = useState<string>("");
  const [tokensPerSecond, setTokensPerSecond] = useState<number>(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentRequestId, setCurrentRequestId] = useState<string | null>(null);

  // Clean up streaming event listener when component unmounts or conversationId changes
  useEffect(() => {
    return () => {
      if (currentRequestId && socket) {
        socket.off(`stream:${currentRequestId}`);
      }
    };
  }, [currentRequestId, socket]);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!socket || !content.trim()) return;

      // Add user message
      addMessage({
        method: "data.message.create",
        params: { conversationId, role: "user", content },
      });

      // Start streaming
      setIsStreaming(true);
      setStreamingMessage("");
      setTokensPerSecond(0);

      const requestId = crypto.randomUUID();
      setCurrentRequestId(requestId);
      const channel = `stream:${requestId}`;

      // Store accumulated message content
      let accumulatedContent = "";

      socket.on(channel, (event: StreamEvent) => {
        switch (event.type) {
          case "token":
            if (event.data.content) {
              accumulatedContent += event.data.content;
              setStreamingMessage(accumulatedContent);
            }
            break;

          case "complete":
            if (event.data.tokensPerSecond) {
              setTokensPerSecond(event.data.tokensPerSecond);
            }
            setIsStreaming(false);

            // Save assistant message
            addMessage({
              method: "data.message.create",
              params: {
                conversationId,
                role: "assistant",
                content: accumulatedContent,
                tokens: event.data.response?.usage?.completion_tokens,
              },
            });

            // Clean up
            socket.off(channel);
            setCurrentRequestId(null);
            setStreamingMessage("");
            break;

          case "error":
            setIsStreaming(false);
            console.error("Streaming error:", event.data.error);
            // Clean up
            socket.off(channel);
            setCurrentRequestId(null);
            setStreamingMessage("");
            break;

          case "toolCall":
            // Tool calls can be handled here if needed
            // For now, they are logged for debugging
            if (process.env.NODE_ENV === "development") {
              // eslint-disable-next-line no-console
              console.log("Tool call:", event.data.toolCall);
            }
            break;
        }
      });

      // Send chat request
      try {
        await socket.emitWithAck("rpc", {
          method: "chat.completions",
          params: { conversationId, message: content, requestId, stream: true },
        });
      } catch (error) {
        console.error("Error sending message:", error);
        setIsStreaming(false);
        socket.off(channel);
        setCurrentRequestId(null);
        setStreamingMessage("");
      }
    },
    [socket, conversationId, addMessage]
  );

  return {
    sendMessage,
    streamingMessage,
    tokensPerSecond,
    isStreaming,
  };
}
