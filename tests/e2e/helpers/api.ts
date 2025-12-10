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
