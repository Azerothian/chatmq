"use client";

/**
 * Knowledge Base landing page - shows when no document is selected
 */
export default function KBPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-gray-500">
      <svg
        className="w-16 h-16 mb-4 text-gray-300"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
        />
      </svg>
      <h2 className="text-xl font-medium text-gray-700">Knowledge Base</h2>
      <p className="mt-2 text-center max-w-md">
        Select a document from the sidebar to view its details, or add a new
        document to get started.
      </p>
    </div>
  );
}
