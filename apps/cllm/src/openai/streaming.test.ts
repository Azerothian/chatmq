import { describe, it, expect, jest, beforeEach, afterEach } from "@jest/globals";

import { streamChatCompletion, calculateTokensPerSecond } from "./streaming.js";
import type { ChatRequest } from "./types.js";

// Mock fetch globally
const mockFetch = jest.fn<typeof fetch>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
global.fetch = mockFetch as any;

describe("streaming", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("calculateTokensPerSecond", () => {
    it("should calculate tokens per second correctly", () => {
      const startTime = 1000;
      const endTime = 3000; // 2 seconds duration
      const tokenCount = 100;

      const result = calculateTokensPerSecond(tokenCount, startTime, endTime);

      expect(result).toBe(50); // 100 tokens / 2 seconds = 50 tokens/s
    });

    it("should return 0 for zero duration", () => {
      const startTime = 1000;
      const endTime = 1000;
      const tokenCount = 100;

      const result = calculateTokensPerSecond(tokenCount, startTime, endTime);

      expect(result).toBe(0);
    });

    it("should return 0 for negative duration", () => {
      const startTime = 2000;
      const endTime = 1000;
      const tokenCount = 100;

      const result = calculateTokensPerSecond(tokenCount, startTime, endTime);

      expect(result).toBe(0);
    });

    it("should handle fractional results", () => {
      const startTime = 0;
      const endTime = 3000; // 3 seconds
      const tokenCount = 100;

      const result = calculateTokensPerSecond(tokenCount, startTime, endTime);

      expect(result).toBeCloseTo(33.33, 2);
    });
  });

  describe("streamChatCompletion", () => {
    it("should stream tokens in order", async () => {
      const tokens: string[] = [];
      const indices: number[] = [];

      // Create a mock SSE stream
      const mockStream = createMockSSEStream([
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: "Hello" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: " world" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: "!" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: {}, finish_reason: "stop" } },
      ]);

      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
        headers: new Headers(),
        status: 200,
        statusText: "OK",
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: (token, index) => {
            tokens.push(token);
            indices.push(index);
          },
          onToolCall: jest.fn(),
          onComplete: jest.fn(),
          onError: jest.fn(),
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(tokens).toEqual(["Hello", " world", "!"]);
      expect(indices).toEqual([0, 0, 0]);
    });

    it("should calculate tokens per second on completion", async () => {
      let tokensPerSecond = 0;
      let completedResponse = null;

      const mockStream = createMockSSEStream([
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: "A" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: "B" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: "C" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: {}, finish_reason: "stop" } },
      ]);

      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
        headers: new Headers(),
        status: 200,
        statusText: "OK",
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: jest.fn(),
          onComplete: (response, tps) => {
            tokensPerSecond = tps;
            completedResponse = response;
          },
          onError: jest.fn(),
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      // Tokens per second should be calculated (even if very high due to mocked stream)
      expect(tokensPerSecond).toBeGreaterThanOrEqual(0);
      expect(completedResponse).toBeDefined();
    });

    it("should handle stream interruption gracefully", async () => {
      const errorHandler = jest.fn();

      // Create a stream that throws an error
      const mockStream = createMockSSEStream([], true);

      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
        headers: new Headers(),
        status: 200,
        statusText: "OK",
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: jest.fn(),
          onComplete: jest.fn(),
          onError: errorHandler,
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(errorHandler).toHaveBeenCalled();
    });

    it("should include full response in complete event", async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let completeResponse: any = null;

      const mockStream = createMockSSEStream([
        { id: "test-123", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { role: "assistant", content: "Complete" } } },
        { id: "test-123", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: " response" } } },
        { id: "test-123", model: "gpt-4", created: 123456, chunk: { index: 0, delta: {}, finish_reason: "stop" } },
      ]);

      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
        headers: new Headers(),
        status: 200,
        statusText: "OK",
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: jest.fn(),
          onComplete: (response) => {
            completeResponse = response;
          },
          onError: jest.fn(),
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(completeResponse).toBeDefined();
      expect(completeResponse.id).toBe("test-123");
      expect(completeResponse.model).toBe("gpt-4");
      expect(completeResponse.choices).toHaveLength(1);
      expect(completeResponse.choices[0].message.content).toBe("Complete response");
    });

    it("should propagate error details in error event", async () => {
      const errorHandler = jest.fn();

      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        text: async () => "Server error details",
        headers: new Headers(),
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: jest.fn(),
          onComplete: jest.fn(),
          onError: errorHandler,
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(errorHandler).toHaveBeenCalled();
      const error = errorHandler.mock.calls[0]?.[0] as Error;
      expect(error).toBeDefined();
      expect(error.message).toContain("500");
      expect(error.message).toContain("Internal Server Error");
    });

    it("should handle tool calls in streaming", async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const toolCalls: any[] = [];

      const mockStream = createMockSSEStream([
        {
          id: "test-1",
          model: "gpt-4",
          created: 123456,
          chunk: {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: 0,
                  id: "call_123",
                  type: "function",
                  function: { name: "get_weather", arguments: "" },
                },
              ],
            },
          },
        },
        {
          id: "test-1",
          model: "gpt-4",
          created: 123456,
          chunk: {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: 0,
                  function: { arguments: '{"location":' },
                },
              ],
            },
          },
        },
        {
          id: "test-1",
          model: "gpt-4",
          created: 123456,
          chunk: {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: 0,
                  function: { arguments: '"NYC"}' },
                },
              ],
            },
          },
        },
        {
          id: "test-1",
          model: "gpt-4",
          created: 123456,
          chunk: { index: 0, delta: {}, finish_reason: "tool_calls" },
        },
      ]);

      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
        headers: new Headers(),
        status: 200,
        statusText: "OK",
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "What's the weather?" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: (toolCall, index) => {
            toolCalls.push({ toolCall, index });
          },
          onComplete: jest.fn(),
          onError: jest.fn(),
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(toolCalls).toHaveLength(1);
      expect(toolCalls[0].toolCall.id).toBe("call_123");
      expect(toolCalls[0].toolCall.function.name).toBe("get_weather");
      expect(toolCalls[0].toolCall.function.arguments).toBe('{"location":"NYC"}');
    });

    it("should handle network errors", async () => {
      const errorHandler = jest.fn();

      // Mock a network error
      mockFetch.mockRejectedValue(new Error("Network error"));

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: jest.fn(),
          onComplete: jest.fn(),
          onError: errorHandler,
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(errorHandler).toHaveBeenCalled();
      const error = errorHandler.mock.calls[0]?.[0] as Error;
      expect(error).toBeDefined();
      expect(error.message).toContain("Network error");
    });

    it("should set stream parameter to true", async () => {
      const mockStream = createMockSSEStream([
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: { content: "Hi" } } },
        { id: "test-1", model: "gpt-4", created: 123456, chunk: { index: 0, delta: {}, finish_reason: "stop" } },
      ]);

      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
        headers: new Headers(),
        status: 200,
        statusText: "OK",
      } as Response);

      const request: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hi" }],
        stream: false, // Should be overridden
      };

      await streamChatCompletion(
        request,
        {
          onToken: jest.fn(),
          onToolCall: jest.fn(),
          onComplete: jest.fn(),
          onError: jest.fn(),
        },
        {
          baseUrl: "http://localhost:8000/v1/",
          timeout: 5000,
        }
      );

      expect(mockFetch).toHaveBeenCalled();
      const fetchCall = mockFetch.mock.calls[0];
      if (fetchCall && fetchCall[1]) {
        const body = JSON.parse((fetchCall[1] as RequestInit).body as string);
        expect(body.stream).toBe(true);
      }
    });
  });
});

// Helper function to create a mock SSE stream
function createMockSSEStream(
  chunks: Array<{
    id: string;
    model: string;
    created: number;
    chunk: {
      index: number;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delta: any;
      finish_reason?: string;
    };
  }>,
  shouldError = false
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      if (shouldError) {
        controller.error(new Error("Stream error"));
        return;
      }

      try {
        for (const { id, model, created, chunk } of chunks) {
          const streamChunk = {
            id,
            object: "chat.completion.chunk",
            created,
            model,
            choices: [
              {
                index: chunk.index,
                delta: chunk.delta,
                finish_reason: chunk.finish_reason || null,
              },
            ],
          };

          const line = `data: ${JSON.stringify(streamChunk)}\n\n`;
          controller.enqueue(encoder.encode(line));
        }

        // Send [DONE] marker
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}
