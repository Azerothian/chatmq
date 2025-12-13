"use client";

import type { KBSourceType } from "@chatmq/shared";
import { useState, useRef, type FormEvent } from "react";

import { useKBDocuments } from "@/hooks/useKBDocuments";

interface KBUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type UploadTab = "file" | "url" | "text";

/**
 * Modal for uploading documents to Knowledge Base
 * Supports file upload, URL, and raw text input
 */
export function KBUploadModal({ isOpen, onClose }: KBUploadModalProps) {
  const [activeTab, setActiveTab] = useState<UploadTab>("file");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [textContent, setTextContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { ingest, isIngesting } = useKBDocuments();

  const resetForm = () => {
    setTitle("");
    setUrl("");
    setTextContent("");
    setSelectedFile(null);
    setUploadProgress(0);
    setError(null);
  };

  const handleClose = () => {
    if (!isIngesting) {
      resetForm();
      onClose();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, "")); // Remove extension for title
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (activeTab === "file" && selectedFile) {
        // Read file as base64
        const reader = new FileReader();
        reader.onprogress = (event) => {
          if (event.lengthComputable) {
            setUploadProgress(Math.round((event.loaded / event.total) * 50));
          }
        };
        reader.onload = async () => {
          try {
            setUploadProgress(50);
            const base64 = (reader.result as string).split(",")[1];
            await ingest({
              title: title || selectedFile.name,
              sourceType: "file" as KBSourceType,
              fileData: base64,
              fileName: selectedFile.name,
              mimeType: selectedFile.type,
            });
            setUploadProgress(100);
            resetForm();
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Upload failed");
            setUploadProgress(0);
          }
        };
        reader.onerror = () => {
          setError("Failed to read file");
          setUploadProgress(0);
        };
        reader.readAsDataURL(selectedFile);
      } else if (activeTab === "url" && url) {
        await ingest({
          title: title || url,
          sourceType: "url" as KBSourceType,
          sourceUrl: url,
        });
        resetForm();
        onClose();
      } else if (activeTab === "text" && textContent) {
        await ingest({
          title: title || "Untitled Document",
          sourceType: "text" as KBSourceType,
          content: textContent,
        });
        resetForm();
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const isValid = () => {
    if (!title && activeTab !== "url") return false;
    if (activeTab === "file" && !selectedFile) return false;
    if (activeTab === "url" && !url) return false;
    if (activeTab === "text" && !textContent) return false;
    return true;
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      data-testid="kb-upload-modal"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        // Only close if clicking directly on the backdrop (this element)
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      {/* Modal content */}
      <div
        className="relative bg-white rounded-lg shadow-xl w-full max-w-md"
        data-testid="kb-upload-modal-content"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Add Document</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600"
            disabled={isIngesting}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b">
          {(["file", "url", "text"] as UploadTab[]).map((tab) => (
            <button
              key={tab}
              data-testid={`kb-upload-tab-${tab}`}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 px-4 py-2 text-sm font-medium capitalize ${
                activeTab === tab
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-600 hover:text-gray-900"
              }`}
              disabled={isIngesting}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Title field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={activeTab === "url" ? "Optional (uses URL)" : "Document title"}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isIngesting}
            />
          </div>

          {/* Tab-specific content */}
          {activeTab === "file" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                File
              </label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="hidden"
                disabled={isIngesting}
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 rounded-md p-6 text-center cursor-pointer hover:border-blue-500 transition-colors"
              >
                {selectedFile ? (
                  <div>
                    <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div>
                    <svg className="mx-auto w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="mt-2 text-sm text-gray-600">Click to upload or drag and drop</p>
                    <p className="text-xs text-gray-500">PDF, DOCX, TXT, and more</p>
                  </div>
                )}
              </div>
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="mt-2">
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{uploadProgress}%</p>
                </div>
              )}
            </div>
          )}

          {activeTab === "url" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                URL
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/document.pdf"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={isIngesting}
              />
            </div>
          )}

          {activeTab === "text" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Content
              </label>
              <textarea
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Paste or type your content here..."
                rows={6}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                disabled={isIngesting}
              />
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              data-testid="kb-upload-cancel"
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md"
              disabled={isIngesting}
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="kb-upload-submit"
              disabled={!isValid() || isIngesting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isIngesting ? "Uploading..." : "Add Document"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
