"use client";

import type { KBSearchResult } from "@chatmq/shared";
import { useRouter } from "next/navigation";

interface KBSearchResultsProps {
  results: KBSearchResult[];
  isSearching: boolean;
  query: string;
  onResultClick?: () => void;
}

/**
 * Display search results from Knowledge Base
 */
export function KBSearchResults({
  results,
  isSearching,
  query,
  onResultClick,
}: KBSearchResultsProps) {
  const router = useRouter();

  const handleResultClick = (documentId: string) => {
    router.push(`/kb/${documentId}`);
    onResultClick?.();
  };

  if (query.length < 3) {
    return (
      <div className="p-4 text-center text-sm text-gray-500">
        Type at least 3 characters to search
      </div>
    );
  }

  if (isSearching) {
    return (
      <div className="p-4 text-center">
        <div className="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
        <p className="mt-2 text-sm text-gray-500">Searching...</p>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="p-4 text-center text-sm text-gray-500">
        No results found for "{query}"
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {results.map((result) => (
        <button
          key={result.chunkId}
          onClick={() => handleResultClick(result.documentId)}
          className="w-full p-3 text-left hover:bg-gray-50 transition-colors"
          data-testid={`kb-search-result-${result.chunkId}`}
        >
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-medium text-sm text-gray-900 truncate">
              {result.documentTitle}
            </h4>
            <span
              className="text-xs text-gray-400 flex-shrink-0"
              title={`Relevance score: ${result.score.toFixed(3)}`}
            >
              {Math.round(result.score * 100)}%
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-600 line-clamp-2">
            {result.content.substring(0, 200)}
            {result.content.length > 200 ? "..." : ""}
          </p>
          {result.metadata.pageNumber && (
            <span className="mt-1 inline-block text-xs text-gray-400">
              Page {result.metadata.pageNumber}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
