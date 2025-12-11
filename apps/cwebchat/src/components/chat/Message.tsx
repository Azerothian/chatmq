"use client";

import type { Message as MessageType } from "@chatmq/shared";
import { Bot, Info, User } from "lucide-react";
import React from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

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
      className={cn("mb-4 flex", isUser ? "justify-end" : "justify-start")}
      data-testid={`message-${message._id}`}
    >
      <Card
        className={cn(
          "max-w-[80%] px-4 py-3 border-0",
          isUser
            ? "bg-primary text-primary-foreground"
            : isSystem
              ? "bg-muted text-muted-foreground italic"
              : "bg-secondary text-secondary-foreground"
        )}
      >
        <div className="flex items-start gap-3">
          {!isUser && (
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarFallback
                className={cn(
                  isSystem ? "bg-muted-foreground/50" : "bg-primary"
                )}
              >
                {isSystem ? <Info className="h-4 w-4 text-background" /> : <Bot className="h-4 w-4 text-primary-foreground" />}
              </AvatarFallback>
            </Avatar>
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
              <p
                className={cn(
                  "text-xs mt-2",
                  isUser ? "text-primary-foreground/70" : "text-muted-foreground"
                )}
              >
                {message.tokens} tokens
              </p>
            )}
          </div>
          {isUser && (
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarFallback className="bg-primary-foreground/20">
                <User className="h-4 w-4 text-primary-foreground" />
              </AvatarFallback>
            </Avatar>
          )}
        </div>
      </Card>
    </div>
  );
}
