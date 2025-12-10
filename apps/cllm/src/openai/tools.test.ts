// Tool execution loop tests

import type { UserContext } from "@chatmq/shared";
import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import type { AGClientSocket } from "socketcluster-client";

import type { MCPExecutor } from "../mcp/executor.js";

import type { OpenAIClient } from "./client.js";
import { processWithTools, hasToolCalls, extractToolCalls } from "./tools.js";
import type { ChatRequest, ChatResponse, ToolCall } from "./types.js";

describe("Tool execution loop", () => {
  let mockOpenAIClient: jest.Mocked<OpenAIClient>;
  let mockExecutor: jest.Mocked<MCPExecutor>;
  let context: {
    userContext: UserContext;
    socket: AGClientSocket;
    correlationId: string;
  };

  beforeEach(() => {
    mockOpenAIClient = {
      chatCompletion: jest.fn<(request: ChatRequest) => Promise<ChatResponse>>(),
    } as unknown as jest.Mocked<OpenAIClient>;

    mockExecutor = {
      executeToolCall: jest.fn(),
      executeToolCalls: jest.fn(),
    } as unknown as jest.Mocked<MCPExecutor>;

    context = {
      userContext: {
        userId: "test-user",
        roles: ["user"],
        permissions: ["mcp.use"],
      },
      socket: {} as unknown as AGClientSocket,
      correlationId: "test-correlation-id",
    };
  });

  describe("processWithTools", () => {
    it("should return response immediately if no tool calls", async () => {
      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hello" }],
      };

      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "Hi there!" },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      mockOpenAIClient.chatCompletion.mockResolvedValue(response);

      const result = await processWithTools(mockOpenAIClient, mockExecutor, request, context);

      expect(result).toBe(response);
      expect(mockOpenAIClient.chatCompletion).toHaveBeenCalledTimes(1);
      expect(mockExecutor.executeToolCalls).not.toHaveBeenCalled();
    });

    it("should execute tool calls and continue conversation", async () => {
      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "What's the weather?" }],
      };

      const toolCall: ToolCall = {
        id: "call_123",
        type: "function",
        function: {
          name: "get_weather",
          arguments: JSON.stringify({ location: "San Francisco" }),
        },
      };

      const responseWithToolCall: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "",
              tool_calls: [toolCall],
            },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      const finalResponse: ChatResponse = {
        id: "resp-2",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "It's sunny in San Francisco!",
            },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 20, completion_tokens: 10, total_tokens: 30 },
      };

      mockOpenAIClient.chatCompletion
        .mockResolvedValueOnce(responseWithToolCall)
        .mockResolvedValueOnce(finalResponse);

      mockExecutor.executeToolCalls.mockResolvedValue([
        {
          tool_call_id: "call_123",
          role: "tool",
          content: JSON.stringify({ temperature: 72, condition: "sunny" }),
        },
      ]);

      const result = await processWithTools(mockOpenAIClient, mockExecutor, request, context);

      expect(result).toBe(finalResponse);
      expect(mockOpenAIClient.chatCompletion).toHaveBeenCalledTimes(2);
      expect(mockExecutor.executeToolCalls).toHaveBeenCalledTimes(1);

      // Verify second call includes tool results
      const secondCall = mockOpenAIClient.chatCompletion.mock.calls[1]?.[0];
      expect(secondCall?.messages).toHaveLength(3); // user + assistant + tool
      expect(secondCall?.messages[1]?.role).toBe("assistant");
      expect(secondCall?.messages[1]?.tool_calls).toEqual([toolCall]);
      expect(secondCall?.messages[2]?.role).toBe("tool");
      expect(secondCall?.messages[2]?.tool_call_id).toBe("call_123");
    });

    it("should handle multiple tool call rounds", async () => {
      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Multi-step task" }],
      };

      const toolCall1: ToolCall = {
        id: "call_1",
        type: "function",
        function: { name: "step1", arguments: "{}" },
      };

      const toolCall2: ToolCall = {
        id: "call_2",
        type: "function",
        function: { name: "step2", arguments: "{}" },
      };

      const response1: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "", tool_calls: [toolCall1] },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      const response2: ChatResponse = {
        id: "resp-2",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "", tool_calls: [toolCall2] },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 20, completion_tokens: 10, total_tokens: 30 },
      };

      const finalResponse: ChatResponse = {
        id: "resp-3",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "Done!" },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 30, completion_tokens: 5, total_tokens: 35 },
      };

      mockOpenAIClient.chatCompletion
        .mockResolvedValueOnce(response1)
        .mockResolvedValueOnce(response2)
        .mockResolvedValueOnce(finalResponse);

      mockExecutor.executeToolCalls
        .mockResolvedValueOnce([
          { tool_call_id: "call_1", role: "tool", content: JSON.stringify({ result: "step1" }) },
        ])
        .mockResolvedValueOnce([
          { tool_call_id: "call_2", role: "tool", content: JSON.stringify({ result: "step2" }) },
        ]);

      const result = await processWithTools(mockOpenAIClient, mockExecutor, request, context);

      expect(result).toBe(finalResponse);
      expect(mockOpenAIClient.chatCompletion).toHaveBeenCalledTimes(3);
      expect(mockExecutor.executeToolCalls).toHaveBeenCalledTimes(2);
    });

    it("should handle multiple parallel tool calls", async () => {
      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Parallel task" }],
      };

      const toolCalls: ToolCall[] = [
        {
          id: "call_1",
          type: "function",
          function: { name: "tool1", arguments: "{}" },
        },
        {
          id: "call_2",
          type: "function",
          function: { name: "tool2", arguments: "{}" },
        },
      ];

      const responseWithToolCalls: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "", tool_calls: toolCalls },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      const finalResponse: ChatResponse = {
        id: "resp-2",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "Both done!" },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 20, completion_tokens: 5, total_tokens: 25 },
      };

      mockOpenAIClient.chatCompletion
        .mockResolvedValueOnce(responseWithToolCalls)
        .mockResolvedValueOnce(finalResponse);

      mockExecutor.executeToolCalls.mockResolvedValue([
        { tool_call_id: "call_1", role: "tool", content: JSON.stringify({ result: 1 }) },
        { tool_call_id: "call_2", role: "tool", content: JSON.stringify({ result: 2 }) },
      ]);

      const result = await processWithTools(mockOpenAIClient, mockExecutor, request, context);

      expect(result).toBe(finalResponse);
      expect(mockExecutor.executeToolCalls).toHaveBeenCalledWith(toolCalls, {
        userContext: context.userContext,
        socket: context.socket,
        correlationId: context.correlationId,
      });

      // Verify both tool results are added
      const secondCall = mockOpenAIClient.chatCompletion.mock.calls[1]?.[0];
      expect(secondCall?.messages).toHaveLength(4); // user + assistant + tool1 + tool2
    });

    it("should preserve original request options", async () => {
      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hello" }],
        temperature: 0.7,
        max_tokens: 100,
        top_p: 0.9,
      };

      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "Hi!" },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      mockOpenAIClient.chatCompletion.mockResolvedValue(response);

      await processWithTools(mockOpenAIClient, mockExecutor, request, context);

      const call = mockOpenAIClient.chatCompletion.mock.calls[0]?.[0];
      expect(call?.temperature).toBe(0.7);
      expect(call?.max_tokens).toBe(100);
      expect(call?.top_p).toBe(0.9);
    });

    it("should handle empty tool_calls array", async () => {
      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hello" }],
      };

      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "", tool_calls: [] },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      mockOpenAIClient.chatCompletion.mockResolvedValue(response);

      const result = await processWithTools(mockOpenAIClient, mockExecutor, request, context);

      expect(result).toBe(response);
      expect(mockOpenAIClient.chatCompletion).toHaveBeenCalledTimes(1);
      expect(mockExecutor.executeToolCalls).not.toHaveBeenCalled();
    });
  });

  describe("hasToolCalls", () => {
    it("should return true for response with tool calls", () => {
      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "",
              tool_calls: [
                {
                  id: "call_1",
                  type: "function",
                  function: { name: "test", arguments: "{}" },
                },
              ],
            },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      expect(hasToolCalls(response)).toBe(true);
    });

    it("should return false for response without tool calls", () => {
      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "Hello" },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      expect(hasToolCalls(response)).toBe(false);
    });

    it("should return false for empty tool_calls array", () => {
      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "", tool_calls: [] },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      expect(hasToolCalls(response)).toBe(false);
    });
  });

  describe("extractToolCalls", () => {
    it("should extract tool calls from response", () => {
      const toolCalls: ToolCall[] = [
        {
          id: "call_1",
          type: "function",
          function: { name: "test", arguments: "{}" },
        },
      ];

      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "", tool_calls: toolCalls },
            finish_reason: "tool_calls",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      expect(extractToolCalls(response)).toEqual(toolCalls);
    });

    it("should return empty array if no tool calls", () => {
      const response: ChatResponse = {
        id: "resp-1",
        object: "chat.completion",
        created: Date.now(),
        model: "gpt-4",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "Hello" },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      expect(extractToolCalls(response)).toEqual([]);
    });
  });
});
