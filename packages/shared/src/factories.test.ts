import { describe, it, expect, beforeEach } from 'vitest';

import {
  createTestUser,
  createTestConversation,
  createTestMessage,
  createTestToolCall,
  createTestToolResult,
  resetFactoryCounters,
} from './factories.js';

describe('Test Data Factories', () => {
  beforeEach(() => {
    resetFactoryCounters();
  });

  describe('createTestUser', () => {
    it('should create a user with default values', () => {
      const user = createTestUser();

      expect(user.id).toBe('user-1');
      expect(user.email).toBe('user-user-1@test.com');
      expect(user.preferences.defaultMcpServers).toEqual(['test-server']);
      expect(user.preferences.theme).toBe('light');
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it('should increment user IDs on each call', () => {
      const user1 = createTestUser();
      const user2 = createTestUser();
      const user3 = createTestUser();

      expect(user1.id).toBe('user-1');
      expect(user2.id).toBe('user-2');
      expect(user3.id).toBe('user-3');
    });

    it('should apply overrides', () => {
      const overrides = {
        id: 'custom-id',
        email: 'custom@example.com',
        preferences: {
          defaultMcpServers: ['custom-server'],
          theme: 'dark' as const,
        },
      };

      const user = createTestUser(overrides);

      expect(user.id).toBe('custom-id');
      expect(user.email).toBe('custom@example.com');
      expect(user.preferences.defaultMcpServers).toEqual(['custom-server']);
      expect(user.preferences.theme).toBe('dark');
    });

    it('should apply partial overrides', () => {
      const user = createTestUser({ email: 'partial@example.com' });

      expect(user.id).toBe('user-1');
      expect(user.email).toBe('partial@example.com');
      expect(user.preferences.theme).toBe('light');
    });
  });

  describe('createTestConversation', () => {
    it('should create a conversation with default values', () => {
      const conversation = createTestConversation();

      expect(conversation._id).toBe('conv-1');
      expect(conversation.userId).toBe('user-1');
      expect(conversation.title).toBe('Test Conversation');
      expect(conversation.metadata.mcpServersUsed).toEqual([]);
      expect(conversation.metadata.totalTokens).toBe(0);
      expect(conversation.status).toBe('active');
      expect(conversation.createdAt).toBeInstanceOf(Date);
      expect(conversation.updatedAt).toBeInstanceOf(Date);
    });

    it('should increment conversation IDs on each call', () => {
      const conv1 = createTestConversation();
      const conv2 = createTestConversation();
      const conv3 = createTestConversation();

      expect(conv1._id).toBe('conv-1');
      expect(conv2._id).toBe('conv-2');
      expect(conv3._id).toBe('conv-3');
    });

    it('should apply overrides', () => {
      const overrides = {
        _id: 'custom-conv-id',
        userId: 'user-123',
        title: 'Custom Title',
        metadata: {
          mcpServersUsed: ['server1', 'server2'],
          totalTokens: 1000,
        },
        status: 'archived' as const,
      };

      const conversation = createTestConversation(overrides);

      expect(conversation._id).toBe('custom-conv-id');
      expect(conversation.userId).toBe('user-123');
      expect(conversation.title).toBe('Custom Title');
      expect(conversation.metadata.mcpServersUsed).toEqual(['server1', 'server2']);
      expect(conversation.metadata.totalTokens).toBe(1000);
      expect(conversation.status).toBe('archived');
    });

    it('should apply partial overrides', () => {
      const conversation = createTestConversation({ title: 'Partial Override' });

      expect(conversation._id).toBe('conv-1');
      expect(conversation.title).toBe('Partial Override');
      expect(conversation.userId).toBe('user-1');
    });
  });

  describe('createTestMessage', () => {
    it('should create a message with default values', () => {
      const message = createTestMessage();

      expect(message._id).toBe('msg-1');
      expect(message.conversationId).toBe('conv-1');
      expect(message.role).toBe('user');
      expect(message.content).toBe('Test message');
      expect(message.timestamp).toBeInstanceOf(Date);
      expect(message.tokens).toBe(10);
    });

    it('should increment message IDs on each call', () => {
      const msg1 = createTestMessage();
      const msg2 = createTestMessage();
      const msg3 = createTestMessage();

      expect(msg1._id).toBe('msg-1');
      expect(msg2._id).toBe('msg-2');
      expect(msg3._id).toBe('msg-3');
    });

    it('should apply overrides', () => {
      const overrides = {
        _id: 'custom-msg-id',
        conversationId: 'conv-123',
        role: 'assistant' as const,
        content: 'Custom content',
        tokens: 50,
      };

      const message = createTestMessage(overrides);

      expect(message._id).toBe('custom-msg-id');
      expect(message.conversationId).toBe('conv-123');
      expect(message.role).toBe('assistant');
      expect(message.content).toBe('Custom content');
      expect(message.tokens).toBe(50);
    });

    it('should support all message roles', () => {
      const userMsg = createTestMessage({ role: 'user' });
      const assistantMsg = createTestMessage({ role: 'assistant' });
      const systemMsg = createTestMessage({ role: 'system' });
      const toolMsg = createTestMessage({ role: 'tool' });

      expect(userMsg.role).toBe('user');
      expect(assistantMsg.role).toBe('assistant');
      expect(systemMsg.role).toBe('system');
      expect(toolMsg.role).toBe('tool');
    });

    it('should support toolCalls and toolResults', () => {
      const message = createTestMessage({
        toolCalls: [{ id: 'tool-1', name: 'test', arguments: {} }],
        toolResults: [{ toolCallId: 'tool-1', content: 'result', isError: false }],
      });

      expect(message.toolCalls).toHaveLength(1);
      expect(message.toolResults).toHaveLength(1);
    });
  });

  describe('createTestToolCall', () => {
    it('should create a tool call with default values', () => {
      const toolCall = createTestToolCall();

      expect(toolCall.id).toBe('tool-1');
      expect(toolCall.name).toBe('test_tool');
      expect(toolCall.arguments).toEqual({});
    });

    it('should increment tool call IDs on each call', () => {
      const tool1 = createTestToolCall();
      const tool2 = createTestToolCall();
      const tool3 = createTestToolCall();

      expect(tool1.id).toBe('tool-1');
      expect(tool2.id).toBe('tool-2');
      expect(tool3.id).toBe('tool-3');
    });

    it('should apply overrides', () => {
      const overrides = {
        id: 'custom-tool-id',
        name: 'custom_tool',
        arguments: { param1: 'value1', param2: 42 },
      };

      const toolCall = createTestToolCall(overrides);

      expect(toolCall.id).toBe('custom-tool-id');
      expect(toolCall.name).toBe('custom_tool');
      expect(toolCall.arguments).toEqual({ param1: 'value1', param2: 42 });
    });
  });

  describe('createTestToolResult', () => {
    it('should create a tool result with default values', () => {
      const result = createTestToolResult();

      expect(result.toolCallId).toBe('tool-1');
      expect(result.content).toBe('Test result');
      expect(result.isError).toBe(false);
    });

    it('should apply overrides', () => {
      const overrides = {
        toolCallId: 'custom-tool-id',
        content: 'Custom result',
        isError: true,
      };

      const result = createTestToolResult(overrides);

      expect(result.toolCallId).toBe('custom-tool-id');
      expect(result.content).toBe('Custom result');
      expect(result.isError).toBe(true);
    });

    it('should support error results', () => {
      const errorResult = createTestToolResult({
        content: 'Error message',
        isError: true,
      });

      expect(errorResult.isError).toBe(true);
      expect(errorResult.content).toBe('Error message');
    });
  });

  describe('resetFactoryCounters', () => {
    it('should reset all counters to 1', () => {
      // Create some entities to increment counters
      createTestUser();
      createTestUser();
      createTestConversation();
      createTestConversation();
      createTestMessage();
      createTestToolCall();

      // Reset counters
      resetFactoryCounters();

      // Create new entities - should start from 1 again
      const user = createTestUser();
      const conversation = createTestConversation();
      const message = createTestMessage();
      const toolCall = createTestToolCall();

      expect(user.id).toBe('user-1');
      expect(conversation._id).toBe('conv-1');
      expect(message._id).toBe('msg-1');
      expect(toolCall.id).toBe('tool-1');
    });

    it('should be called in beforeEach to ensure test isolation', () => {
      // This test relies on beforeEach calling resetFactoryCounters
      const user1 = createTestUser();
      expect(user1.id).toBe('user-1');
    });
  });

  describe('Factory integration', () => {
    it('should create related entities with consistent IDs', () => {
      const user = createTestUser();
      const conversation = createTestConversation({ userId: user.id });
      const message = createTestMessage({ conversationId: conversation._id });

      expect(conversation.userId).toBe(user.id);
      expect(message.conversationId).toBe(conversation._id);
    });

    it('should support creating complex message structures', () => {
      const toolCall = createTestToolCall();
      const toolResult = createTestToolResult({ toolCallId: toolCall.id });
      const message = createTestMessage({
        role: 'assistant',
        toolCalls: [toolCall],
        toolResults: [toolResult],
      });

      expect(message.toolCalls).toHaveLength(1);
      expect(message.toolResults).toHaveLength(1);
      expect(message.toolResults![0].toolCallId).toBe(toolCall.id);
    });
  });
});
