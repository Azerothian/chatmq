"use client";

import type { KBDocument, KBDocumentStatusResponse } from "@chatmq/shared";
import { useQueryClient } from "@tanstack/react-query";

import { useSocketQuery } from "@/lib/socket-query";

/**
 * Hook to fetch a single KB document with automatic status polling
 * Polls every 2 seconds while document is pending or processing
 */
export function useKBDocument(documentId: string | undefined) {
  const queryClient = useQueryClient();

  // Get document details
  const {
    data: document,
    isLoading,
    error,
    refetch,
  } = useSocketQuery<KBDocument>(
    ["kb-document", documentId],
    "rpc",
    { method: "data.kb.document.get", params: { id: documentId } },
    { enabled: !!documentId }
  );

  // Poll status while processing
  const { data: statusData } = useSocketQuery<KBDocumentStatusResponse>(
    ["kb-document-status", documentId],
    "rpc",
    { method: "data.kb.document.status", params: { id: documentId } },
    {
      enabled:
        !!documentId &&
        (document?.status === "pending" || document?.status === "processing"),
      refetchInterval: 2000, // Poll every 2 seconds
      refetchIntervalInBackground: false,
    }
  );

  // When status changes, invalidate the document query to refresh full data
  const currentStatus = statusData?.status ?? document?.status;
  if (
    currentStatus &&
    document?.status &&
    currentStatus !== document.status &&
    (currentStatus === "ready" || currentStatus === "failed")
  ) {
    queryClient.invalidateQueries({ queryKey: ["kb-document", documentId] });
    queryClient.invalidateQueries({ queryKey: ["kb-documents"] });
  }

  return {
    document,
    status: statusData?.status ?? document?.status,
    chunkCount: statusData?.chunkCount ?? document?.chunkCount ?? 0,
    totalTokens: statusData?.totalTokens ?? document?.totalTokens ?? 0,
    errorMessage: statusData?.errorMessage ?? document?.errorMessage,
    isLoading,
    error,
    refetch,
  };
}
