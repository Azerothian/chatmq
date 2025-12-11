"use client";

import type { KBSearchResponse } from "@chatmq/shared";

import { useSocketQuery } from "@/lib/socket-query";

/**
 * Hook to search Knowledge Base documents
 * Only triggers search when query has 3+ characters
 */
export function useKBSearch(query: string, documentIds?: string[]) {
  const { data, isLoading, error } = useSocketQuery<KBSearchResponse>(
    ["kb-search", query, documentIds],
    "rpc",
    {
      method: "data.kb.search",
      params: { query, limit: 10, documentIds },
    },
    {
      enabled: query.length >= 3,
      staleTime: 30000, // Cache results for 30 seconds
    }
  );

  return {
    results: data?.results ?? [],
    totalResults: data?.totalResults ?? 0,
    searchType: data?.searchType,
    isSearching: isLoading && query.length >= 3,
    error,
  };
}
