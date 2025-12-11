"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

interface NewConversationButtonProps {
  onClick: () => void;
}

/**
 * Button to create a new conversation
 */
export function NewConversationButton({ onClick }: NewConversationButtonProps) {
  return (
    <Button
      onClick={onClick}
      className="w-full"
      aria-label="Create new conversation"
      data-testid="new-conversation"
    >
      <Plus className="mr-2 h-5 w-5" />
      New Chat
    </Button>
  );
}
