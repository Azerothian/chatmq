"use client";

import type { Conversation } from "@chatmq/shared";
import { Archive, Pencil } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConversations } from "@/hooks/useConversations";
import { cn } from "@/lib/utils";

interface ConversationItemProps {
  conversation: Conversation;
  isActive?: boolean;
  onClick: () => void;
}

/**
 * Title editor component
 */
function TitleEditor({
  conversation,
  onDone,
}: {
  conversation: Conversation;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(conversation.title);
  const { update } = useConversations();

  const handleSave = () => {
    if (title.trim() && title !== conversation.title) {
      update(conversation._id, { title: title.trim() });
    }
    onDone();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      onDone();
    }
  };

  return (
    <Input
      type="text"
      value={title}
      onChange={(e) => setTitle(e.target.value)}
      onBlur={handleSave}
      onKeyDown={handleKeyDown}
      className="h-8"
      autoFocus
      onClick={(e) => e.stopPropagation()}
      data-testid="conversation-title-input"
    />
  );
}

/**
 * Format relative time (e.g., "2 hours ago")
 */
function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(date).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(date).toLocaleDateString();
}

/**
 * Individual conversation item in the sidebar
 */
export function ConversationItem({
  conversation,
  isActive = false,
  onClick,
}: ConversationItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const { archive } = useConversations();

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditing(true);
  };

  const handleArchiveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Archive this conversation?")) {
      archive(conversation._id);
    }
  };

  return (
    <div
      className={cn(
        "group relative p-3 cursor-pointer hover:bg-accent transition-colors rounded-md",
        isActive && "bg-accent border-l-4 border-primary"
      )}
      onClick={onClick}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      data-testid={`conversation-item-${conversation._id}`}
    >
      {isEditing ? (
        <TitleEditor
          conversation={conversation}
          onDone={() => setIsEditing(false)}
        />
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p
                className="font-medium truncate text-sm"
                data-testid={`conversation-title-${conversation._id}`}
              >
                {conversation.title || "New Conversation"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {formatRelativeTime(conversation.updatedAt)}
              </p>
            </div>
            {showActions && !isActive && (
              <div className="flex gap-1 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={handleEditClick}
                  title="Edit title"
                  aria-label="Edit conversation title"
                  data-testid={`conversation-edit-${conversation._id}`}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={handleArchiveClick}
                  title="Archive conversation"
                  aria-label="Archive conversation"
                  data-testid={`conversation-archive-${conversation._id}`}
                >
                  <Archive className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
