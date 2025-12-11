import { APIRequestContext } from '@playwright/test';

export async function healthCheck(
  request: APIRequestContext,
  service: string
): Promise<boolean> {
  try {
    const response = await request.get(`${service}/health`);
    return response.ok();
  } catch {
    return false;
  }
}

// ============================================================================
// Knowledge Base API Helpers
// ============================================================================

export interface KBDocument {
  _id: string;
  userId: string;
  title: string;
  sourceType: 'text' | 'url' | 'file';
  status: 'pending' | 'processing' | 'ready' | 'failed';
  chunkCount: number;
  totalTokens: number;
  createdAt: string;
  updatedAt: string;
}

export interface KBIngestResponse {
  documentId: string;
  status: string;
  message: string;
}

export interface KBSearchResult {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  content: string;
  score: number;
}

/**
 * Create a test KB document with text content
 */
export async function createTestKBDocument(
  request: APIRequestContext,
  data: {
    title: string;
    content: string;
  }
): Promise<KBIngestResponse> {
  // Note: This would need to go through the RPC layer
  // For now, return a mock response - in real tests this would use socket.io
  console.log('Creating KB document:', data.title);
  return {
    documentId: 'test-doc-id',
    status: 'pending',
    message: 'Document queued for processing',
  };
}

/**
 * Wait for KB document to reach a specific status
 */
export async function waitForKBDocumentStatus(
  request: APIRequestContext,
  documentId: string,
  targetStatus: 'ready' | 'failed',
  timeoutMs: number = 60000
): Promise<boolean> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    // Poll status - would need RPC integration
    await new Promise(resolve => setTimeout(resolve, 2000));

    // In real implementation, check document status via API
    // For now, just return true after waiting
  }

  return false;
}

/**
 * Delete a KB document
 */
export async function deleteTestKBDocument(
  request: APIRequestContext,
  documentId: string
): Promise<boolean> {
  console.log('Deleting KB document:', documentId);
  return true;
}

/**
 * Search KB documents
 */
export async function searchKBDocuments(
  request: APIRequestContext,
  query: string,
  limit: number = 10
): Promise<KBSearchResult[]> {
  console.log('Searching KB:', query);
  return [];
}

export async function createTestUser(
  request: APIRequestContext,
  userData: {
    username: string;
    email: string;
    password: string;
  }
) {
  const response = await request.post('/api/auth/register', {
    data: userData,
  });
  return response.json();
}

export async function deleteTestUser(
  request: APIRequestContext,
  userId: string
) {
  const response = await request.delete(`/api/users/${userId}`);
  return response.ok();
}

export async function createTestConversation(
  request: APIRequestContext,
  conversationData: {
    name: string;
    participantIds: string[];
  }
) {
  const response = await request.post('/api/conversations', {
    data: conversationData,
  });
  return response.json();
}

export async function sendTestMessage(
  request: APIRequestContext,
  conversationId: string,
  message: string
) {
  const response = await request.post(
    `/api/conversations/${conversationId}/messages`,
    {
      data: { content: message },
    }
  );
  return response.json();
}
