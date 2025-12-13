"use client";

import { useRouter } from "next/navigation";

import { useKBDocument } from "@/hooks/useKBDocument";
import { useKBDocuments } from "@/hooks/useKBDocuments";

import { KBStatusBadge } from "./KBStatusBadge";

interface KBDocumentDetailProps {
  documentId: string;
}

/**
 * Format date for display
 */
function formatDate(date: Date): string {
  return new Date(date).toLocaleString();
}

/**
 * Full document detail view
 * Shows metadata, status, and allows deletion
 */
export function KBDocumentDetail({ documentId }: KBDocumentDetailProps) {
  const router = useRouter();
  const { document, status, chunkCount, totalTokens, errorMessage, isLoading } =
    useKBDocument(documentId);
  const { deleteDocument, isDeleting } = useKBDocuments();

  const handleDelete = async () => {
    if (document && confirm(`Delete "${document.title}"?`)) {
      deleteDocument(documentId);
      router.push("/chat");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!document) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500">
        <p>Document not found</p>
        <button
          onClick={() => router.push("/chat")}
          className="mt-4 text-blue-600 hover:underline"
        >
          Go back
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-semibold text-gray-900 truncate">
              {document.title}
            </h1>
            <div className="flex items-center gap-3 mt-2">
              <KBStatusBadge status={status || document.status} />
              <span className="text-sm text-gray-500 capitalize">
                {document.sourceType}
              </span>
            </div>
          </div>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            data-testid="kb-delete-button"
            className="ml-4 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-md disabled:opacity-50"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Error message */}
        {errorMessage && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <h3 className="font-medium text-red-800">Processing Error</h3>
            <p className="mt-1 text-sm text-red-700">{errorMessage}</p>
          </div>
        )}

        {/* Processing status */}
        {(status === "pending" || status === "processing") && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
              <div>
                <h3 className="font-medium text-blue-800">
                  {status === "pending" ? "Queued" : "Processing"}
                </h3>
                <p className="text-sm text-blue-700">
                  {status === "pending"
                    ? "Document is waiting to be processed..."
                    : `Processing chunks... ${chunkCount} chunks created`}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Metadata */}
        <div className="space-y-6">
          <section>
            <h2 className="text-lg font-medium text-gray-900 mb-3">Details</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-gray-50 p-3 rounded-lg">
                <dt className="text-sm font-medium text-gray-500">Source Type</dt>
                <dd className="mt-1 text-sm text-gray-900 capitalize">
                  {document.sourceType}
                </dd>
              </div>
              {document.sourceUrl && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <dt className="text-sm font-medium text-gray-500">Source URL</dt>
                  <dd className="mt-1 text-sm text-gray-900 truncate">
                    <a
                      href={document.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      {document.sourceUrl}
                    </a>
                  </dd>
                </div>
              )}
              {document.mimeType && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <dt className="text-sm font-medium text-gray-500">MIME Type</dt>
                  <dd className="mt-1 text-sm text-gray-900">{document.mimeType}</dd>
                </div>
              )}
              <div className="bg-gray-50 p-3 rounded-lg">
                <dt className="text-sm font-medium text-gray-500">Created</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {formatDate(document.createdAt)}
                </dd>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <dt className="text-sm font-medium text-gray-500">Updated</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {formatDate(document.updatedAt)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Stats (only if ready) */}
          {status === "ready" && (
            <section>
              <h2 className="text-lg font-medium text-gray-900 mb-3">Statistics</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-green-50 p-3 rounded-lg">
                  <dt className="text-sm font-medium text-green-700">Chunks</dt>
                  <dd className="mt-1 text-2xl font-semibold text-green-900">
                    {chunkCount}
                  </dd>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <dt className="text-sm font-medium text-green-700">Total Tokens</dt>
                  <dd className="mt-1 text-2xl font-semibold text-green-900">
                    {totalTokens.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {/* Custom metadata */}
          {document.metadata && Object.keys(document.metadata).length > 0 && (
            <section>
              <h2 className="text-lg font-medium text-gray-900 mb-3">Metadata</h2>
              <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto">
                {JSON.stringify(document.metadata, null, 2)}
              </pre>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
