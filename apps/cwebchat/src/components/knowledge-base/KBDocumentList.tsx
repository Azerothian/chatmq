"use client";

import type { KBDocument } from "@chatmq/shared";
import { useRouter, useParams } from "next/navigation";

import { KBDocumentItem } from "./KBDocumentItem";

interface KBDocumentListProps {
  documents: KBDocument[];
  isLoading: boolean;
  onDelete?: (documentId: string) => void;
}

/**
 * Skeleton loader for document list
 */
function KBDocumentListSkeleton() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-16 bg-gray-200 rounded animate-pulse"
        />
      ))}
    </div>
  );
}

/**
 * List of Knowledge Base documents
 */
export function KBDocumentList({
  documents,
  isLoading,
  onDelete,
}: KBDocumentListProps) {
  const router = useRouter();
  const params = useParams();
  const activeId = params?.documentId as string | undefined;

  const handleDocumentClick = (documentId: string) => {
    router.push(`/kb/${documentId}`);
  };

  if (isLoading) {
    return <KBDocumentListSkeleton />;
  }

  if (documents.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        <p>No documents yet</p>
        <p className="text-sm mt-2">Click "Add Document" to upload</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {documents.map((document) => (
        <KBDocumentItem
          key={document._id}
          document={document}
          isActive={document._id === activeId}
          onClick={() => handleDocumentClick(document._id)}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
