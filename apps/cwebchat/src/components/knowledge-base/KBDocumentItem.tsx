"use client";

import type { KBDocument } from "@chatmq/shared";

import { KBStatusBadge } from "./KBStatusBadge";

interface KBDocumentItemProps {
  document: KBDocument;
  isActive?: boolean;
  onClick?: () => void;
  onDelete?: (documentId: string) => void;
}

/**
 * Format relative time for display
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
 * Get icon for source type
 */
function getSourceTypeIcon(sourceType: string): string {
  switch (sourceType) {
    case "file":
      return "📄";
    case "url":
      return "🔗";
    case "text":
      return "📝";
    default:
      return "📄";
  }
}

/**
 * Individual document item in the KB list
 */
export function KBDocumentItem({
  document,
  isActive = false,
  onClick,
  onDelete,
}: KBDocumentItemProps) {
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete && confirm(`Delete "${document.title}"?`)) {
      onDelete(document._id);
    }
  };

  return (
    <div
      onClick={onClick}
      className={`group relative p-3 border-b cursor-pointer transition-colors ${
        isActive
          ? "bg-blue-50 border-l-2 border-l-blue-600"
          : "hover:bg-gray-50"
      }`}
      data-testid={`kb-document-item-${document._id}`}
    >
      <div className="flex items-start gap-2">
        <span className="text-base flex-shrink-0" title={document.sourceType}>
          {getSourceTypeIcon(document.sourceType)}
        </span>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-sm text-gray-900 truncate">
            {document.title}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            <KBStatusBadge status={document.status} />
            <span className="text-xs text-gray-500">
              {formatRelativeTime(document.createdAt)}
            </span>
          </div>
          {document.status === "ready" && (
            <p className="text-xs text-gray-500 mt-1">
              {document.chunkCount} chunks
            </p>
          )}
          {document.status === "failed" && document.errorMessage && (
            <p className="text-xs text-red-600 mt-1 truncate" title={document.errorMessage}>
              {document.errorMessage}
            </p>
          )}
        </div>
        <button
          onClick={handleDelete}
          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-600 transition-opacity p-1"
          title="Delete document"
          data-testid={`kb-document-delete-${document._id}`}
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
