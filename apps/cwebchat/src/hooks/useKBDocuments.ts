"use client";

import type {
  KBDocumentListResponse,
  KBIngestRequest,
  KBIngestResponse,
  KBDocumentStatus,
} from "@chatmq/shared";
import { useQueryClient } from "@tanstack/react-query";

import { useSocketQuery, useSocketMutation } from "@/lib/socket-query";

interface IngestParams {
  method: string;
  params: KBIngestRequest;
}

interface DeleteParams {
  method: string;
  params: { id: string };
}

interface DeleteResponse {
  success: boolean;
  chunksDeleted: number;
}

/**
 * Hook to manage Knowledge Base documents
 * Provides list, ingest, and delete operations
 */
export function useKBDocuments(statusFilter?: KBDocumentStatus) {
  const queryClient = useQueryClient();

  // List documents
  const { data, isLoading, error } = useSocketQuery<KBDocumentListResponse>(
    ["kb-documents", statusFilter],
    "rpc",
    {
      method: "data.kb.document.list",
      params: statusFilter ? { status: statusFilter } : {},
    }
  );

  // Ingest mutation
  const ingestMutation = useSocketMutation<KBIngestResponse, IngestParams>(
    "rpc",
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["kb-documents"] });
      },
    }
  );

  // Delete mutation
  const deleteMutation = useSocketMutation<DeleteResponse, DeleteParams>(
    "rpc",
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["kb-documents"] });
      },
    }
  );

  return {
    documents: data?.documents ?? [],
    total: data?.total ?? 0,
    isLoading,
    error,
    ingest: (request: KBIngestRequest) =>
      ingestMutation.mutateAsync({
        method: "data.kb.document.ingest",
        params: request,
      }),
    deleteDocument: (documentId: string) =>
      deleteMutation.mutate({
        method: "data.kb.document.delete",
        params: { id: documentId },
      }),
    isIngesting: ingestMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
