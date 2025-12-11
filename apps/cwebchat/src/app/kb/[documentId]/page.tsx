"use client";

import { use } from "react";

import { KBDocumentDetail } from "@/components/knowledge-base/KBDocumentDetail";

interface KBDocumentPageProps {
  params: Promise<{ documentId: string }>;
}

/**
 * Knowledge Base document detail page
 */
export default function KBDocumentPage({ params }: KBDocumentPageProps) {
  const { documentId } = use(params);
  return <KBDocumentDetail documentId={documentId} />;
}
