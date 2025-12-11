"use client";

import { useState, useCallback } from "react";

import { useKBDocuments } from "@/hooks/useKBDocuments";
import { useKBSearch } from "@/hooks/useKBSearch";

import { KBDocumentList } from "./KBDocumentList";
import { KBSearchInput } from "./KBSearchInput";
import { KBSearchResults } from "./KBSearchResults";
import { KBUploadModal } from "./KBUploadModal";

/**
 * Main Knowledge Base panel for the sidebar
 * Contains upload button, search, and document list
 */
export function KBPanel() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { documents, isLoading, deleteDocument } = useKBDocuments();
  const { results, isSearching } = useKBSearch(searchQuery);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const isShowingSearch = searchQuery.length >= 3;

  return (
    <div className="flex flex-col h-full">
      {/* Upload button */}
      <div className="p-4 border-b">
        <button
          onClick={() => setIsUploadModalOpen(true)}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded transition-colors"
          data-testid="kb-upload-button"
        >
          Add Document
        </button>
      </div>

      {/* Search input */}
      <div className="p-3 border-b">
        <KBSearchInput onSearch={handleSearch} />
      </div>

      {/* Content: either search results or document list */}
      <div className="flex-1 overflow-y-auto">
        {isShowingSearch ? (
          <KBSearchResults
            results={results}
            isSearching={isSearching}
            query={searchQuery}
            onResultClick={() => setSearchQuery("")}
          />
        ) : (
          <KBDocumentList
            documents={documents}
            isLoading={isLoading}
            onDelete={deleteDocument}
          />
        )}
      </div>

      <KBUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
    </div>
  );
}
