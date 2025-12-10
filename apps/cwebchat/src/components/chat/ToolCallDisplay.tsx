"use client";

import type { ToolCall } from "@chatmq/shared";
import React, { useState } from "react";

interface ToolCallDisplayProps {
  toolCalls: ToolCall[];
}

/**
 * Component to display tool calls in a message
 */
export function ToolCallDisplay({ toolCalls }: ToolCallDisplayProps) {
  const [expandedCalls, setExpandedCalls] = useState<Set<string>>(new Set());

  const toggleExpanded = (id: string) => {
    setExpandedCalls((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  if (!toolCalls || toolCalls.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-gray-700">Tool Calls:</div>
      {toolCalls.map((toolCall) => {
        const isExpanded = expandedCalls.has(toolCall.id);
        return (
          <div
            key={toolCall.id}
            className="border border-gray-300 rounded bg-white p-2"
            data-testid={`tool-call-${toolCall.id}`}
          >
            <button
              onClick={() => toggleExpanded(toolCall.id)}
              className="w-full text-left flex items-center justify-between hover:bg-gray-50 px-2 py-1 rounded"
            >
              <span className="font-mono text-sm text-blue-600">
                {toolCall.name}
              </span>
              <span className="text-gray-500 text-xs">
                {isExpanded ? "−" : "+"}
              </span>
            </button>
            {isExpanded && (
              <div className="mt-2 pl-2">
                <div className="text-xs text-gray-600 mb-1">Arguments:</div>
                <pre className="text-xs bg-gray-50 p-2 rounded overflow-x-auto">
                  {JSON.stringify(toolCall.arguments, null, 2)}
                </pre>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
