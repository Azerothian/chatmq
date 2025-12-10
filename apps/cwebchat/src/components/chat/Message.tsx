"use client";

import type { Message as MessageType } from "@chatmq/shared";
import React from "react";

import { ToolCallDisplay } from "./ToolCallDisplay";

interface MessageProps {
  message: MessageType;
}

/**
 * Message component displays a single message with role-based styling
 */
export function Message({ message }: MessageProps) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";

  return (
    <div
      className={`mb-4 flex ${isUser ? "justify-end" : "justify-start"}`}
      data-testid={`message-${message._id}`}
    >
      <div
        className={`max-w-[80%] rounded-lg px-4 py-3 ${
          isUser
            ? "bg-blue-600 text-white"
            : isSystem
              ? "bg-gray-200 text-gray-800 italic"
              : "bg-gray-100 text-gray-900"
        }`}
      >
        <div className="flex items-start gap-3">
          {!isUser && (
            <div className="flex-shrink-0 mt-1">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  isSystem ? "bg-gray-400" : "bg-blue-500"
                }`}
              >
                <span className="text-white text-sm font-semibold">
                  {isSystem ? "S" : "AI"}
                </span>
              </div>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="whitespace-pre-wrap break-words">
              {message.content}
            </div>
            {message.toolCalls && message.toolCalls.length > 0 && (
              <div className="mt-3">
                <ToolCallDisplay toolCalls={message.toolCalls} />
              </div>
            )}
            {message.tokens && (
              <div
                className={`text-xs mt-2 ${isUser ? "text-blue-200" : "text-gray-500"}`}
              >
                {message.tokens} tokens
              </div>
            )}
          </div>
          {isUser && (
            <div className="flex-shrink-0 mt-1">
              <div className="w-8 h-8 rounded-full bg-blue-800 flex items-center justify-center">
                <span className="text-white text-sm font-semibold">U</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
