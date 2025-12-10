"use client";

import React from "react";

interface StreamingMessageProps {
  content: string;
  tokensPerSecond?: number;
}

/**
 * Component to display a streaming message from the assistant
 */
export function StreamingMessage({
  content,
  tokensPerSecond,
}: StreamingMessageProps) {
  return (
    <div className="mb-4 flex justify-start" data-testid="streaming-message">
      <div className="max-w-[80%] rounded-lg px-4 py-3 bg-gray-100 text-gray-900">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-1">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
              <span className="text-white text-sm font-semibold">AI</span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="whitespace-pre-wrap break-words">
              {content}
              <span className="inline-block w-2 h-4 bg-blue-500 ml-1 animate-pulse" />
            </div>
            {tokensPerSecond && tokensPerSecond > 0 && (
              <div className="text-xs text-gray-500 mt-2">
                {tokensPerSecond.toFixed(1)} tokens/sec
              </div>
            )}
            {!content && (
              <div className="text-gray-400 italic">Thinking...</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
