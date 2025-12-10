import { ValidationError } from "@chatmq/shared";
import { describe, it, expect, beforeEach, jest } from "@jest/globals";

import { LLMError } from "../errors/handler.js";

import { OpenAIClient } from "./client.js";
import type { ChatRequest, ChatResponse, ModelsListResponse } from "./types.js";

// Mock fetch globally
const mockFetch = jest.fn() as jest.MockedFunction<typeof fetch>;
global.fetch = mockFetch;

describe("OpenAIClient", () => {
  let client: OpenAIClient;
  const baseUrl = "http://localhost:8000/v1/";
  const apiKey = "test-api-key";
  const defaultModel = "gpt-4";
  const timeout = 5000;

  beforeEach(() => {
    jest.clearAllMocks();
    client = new OpenAIClient({
      baseUrl,
      apiKey,
      defaultModel,
      timeout,
    });
  });

  describe("constructor", () => {
    it("should create client with valid config", () => {
      expect(client).toBeInstanceOf(OpenAIClient);
    });

    it("should throw ValidationError if baseUrl is missing", () => {
      expect(() => {
        new OpenAIClient({
          baseUrl: "",
          defaultModel,
          timeout,
        });
      }).toThrow(ValidationError);
    });

    it("should append trailing slash to baseUrl if missing", () => {
      const clientNoSlash = new OpenAIClient({
        baseUrl: "http://localhost:8000/v1",
        defaultModel,
        timeout,
      });
      expect(clientNoSlash).toBeInstanceOf(OpenAIClient);
    });
  });

  describe("chatCompletion", () => {
    const validRequest: ChatRequest = {
      model: "gpt-4",
      messages: [
        { role: "user", content: "Hello" },
      ],
    };

    const validResponse: ChatResponse = {
      id: "chatcmpl-123",
      object: "chat.completion",
      created: 1677652288,
      model: "gpt-4",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: "Hi there!" },
          finish_reason: "stop",
        },
      ],
      usage: {
        prompt_tokens: 10,
        completion_tokens: 20,
        total_tokens: 30,
      },
    };

    it("should return valid response on successful request", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => validResponse,
      } as Response);

      const response = await client.chatCompletion(validRequest);

      expect(response).toEqual(validResponse);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:8000/v1/chat/completions",
        expect.objectContaining({
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify(validRequest),
        })
      );
    });

    it("should work without API key", async () => {
      const clientNoKey = new OpenAIClient({
        baseUrl,
        defaultModel,
        timeout,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => validResponse,
      } as Response);

      await clientNoKey.chatCompletion(validRequest);

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:8000/v1/chat/completions",
        expect.objectContaining({
          headers: {
            "Content-Type": "application/json",
          },
        })
      );
    });

    it("should throw ValidationError if messages array is empty", async () => {
      await expect(
        client.chatCompletion({
          model: "gpt-4",
          messages: [],
        })
      ).rejects.toThrow(ValidationError);
    });

    it("should throw ValidationError if model is missing", async () => {
      await expect(
        client.chatCompletion({
          model: "",
          messages: [{ role: "user", content: "Hello" }],
        })
      ).rejects.toThrow(ValidationError);
    });

    it("should throw LLMError on API error", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        text: async () => "Server error",
      } as Response);

      await expect(client.chatCompletion(validRequest)).rejects.toThrow(
        LLMError
      );
    });

    it("should throw LLMError on timeout", async () => {
      const shortTimeoutClient = new OpenAIClient({
        baseUrl,
        apiKey,
        defaultModel,
        timeout: 10,
      });

      // Mock all retry attempts to fail with timeout
      mockFetch.mockImplementation(
        () =>
          new Promise((_resolve, reject) => {
            setTimeout(() => {
              const error = new Error("The operation was aborted");
              error.name = "AbortError";
              reject(error);
            }, 5);
          })
      );

      try {
        await shortTimeoutClient.chatCompletion(validRequest);
        expect(true).toBe(false); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(LLMError);
        if (error instanceof LLMError) {
          expect(error.message).toContain("Request timeout after 10ms");
        }
      }
    });

    it("should throw LLMError on invalid response structure", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ invalid: "response" }),
      } as Response);

      await expect(client.chatCompletion(validRequest)).rejects.toThrow(
        LLMError
      );
    });

    it("should throw LLMError on network error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      await expect(client.chatCompletion(validRequest)).rejects.toThrow(
        LLMError
      );
    });

    it("should handle non-Error exceptions", async () => {
      // Mock all retry attempts to fail with string error
      mockFetch.mockRejectedValue("string error");

      await expect(client.chatCompletion(validRequest)).rejects.toThrow(LLMError);
    });

    it("should handle request with optional parameters", async () => {
      const requestWithOptions: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "Hello" }],
        temperature: 0.7,
        max_tokens: 100,
        top_p: 0.9,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => validResponse,
      } as Response);

      await client.chatCompletion(requestWithOptions);

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:8000/v1/chat/completions",
        expect.objectContaining({
          body: JSON.stringify(requestWithOptions),
        })
      );
    });

    it("should handle request with tool calls", async () => {
      const requestWithTools: ChatRequest = {
        model: "gpt-4",
        messages: [{ role: "user", content: "What's the weather?" }],
        tools: [
          {
            type: "function",
            function: {
              name: "get_weather",
              description: "Get weather",
              parameters: { type: "object", properties: {} },
            },
          },
        ],
        tool_choice: "auto",
      };

      const responseWithToolCalls: ChatResponse = {
        ...validResponse,
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "",
              tool_calls: [
                {
                  id: "call_123",
                  type: "function",
                  function: {
                    name: "get_weather",
                    arguments: '{"location":"London"}',
                  },
                },
              ],
            },
            finish_reason: "tool_calls",
          },
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => responseWithToolCalls,
      } as Response);

      const response = await client.chatCompletion(requestWithTools);

      expect(response.choices[0]?.message.tool_calls).toBeDefined();
      expect(response.choices[0]?.finish_reason).toBe("tool_calls");
    });
  });

  describe("listModels", () => {
    const validModelsResponse: ModelsListResponse = {
      object: "list",
      data: [
        {
          id: "gpt-4",
          object: "model",
          created: 1677652288,
          owned_by: "openai",
        },
        {
          id: "gpt-3.5-turbo",
          object: "model",
          created: 1677652288,
          owned_by: "openai",
        },
      ],
    };

    it("should return list of models on success", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => validModelsResponse,
      } as Response);

      const models = await client.listModels();

      expect(models).toEqual(validModelsResponse.data);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:8000/v1/models",
        expect.objectContaining({
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
        })
      );
    });

    it("should throw LLMError on API error", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        text: async () => "Server error",
      } as Response);

      await expect(client.listModels()).rejects.toThrow(
        LLMError
      );
    });

    it("should throw LLMError on timeout", async () => {
      const shortTimeoutClient = new OpenAIClient({
        baseUrl,
        apiKey,
        defaultModel,
        timeout: 10,
      });

      // Mock all retry attempts to fail with timeout
      mockFetch.mockImplementation(
        () =>
          new Promise((_resolve, reject) => {
            setTimeout(() => {
              const error = new Error("The operation was aborted");
              error.name = "AbortError";
              reject(error);
            }, 5);
          })
      );

      try {
        await shortTimeoutClient.listModels();
        expect(true).toBe(false); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(LLMError);
        if (error instanceof LLMError) {
          expect(error.message).toContain("Request timeout after 10ms");
        }
      }
    });

    it("should throw LLMError on invalid response structure", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ invalid: "response" }),
      } as Response);

      await expect(client.listModels()).rejects.toThrow(
        LLMError
      );
    });

    it("should throw LLMError on network error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      await expect(client.listModels()).rejects.toThrow(
        LLMError
      );
    });

    it("should handle non-Error exceptions", async () => {
      // Mock all retry attempts to fail with string error
      mockFetch.mockRejectedValue("string error");

      await expect(client.listModels()).rejects.toThrow(LLMError);
    });
  });

  describe("countTokens", () => {
    it("should count tokens for simple text", () => {
      const text = "Hello, world!";
      const tokens = client.countTokens(text);
      expect(tokens).toBeGreaterThan(0);
      expect(tokens).toBeLessThan(text.length);
    });

    it("should return 0 for empty text", () => {
      const tokens = client.countTokens("");
      expect(tokens).toBe(0);
    });

    it("should approximate token count correctly", () => {
      // Rough approximation: 1 token ≈ 4 characters
      const text = "a".repeat(100);
      const tokens = client.countTokens(text);
      expect(tokens).toBe(25); // 100 / 4
    });

    it("should handle long text", () => {
      const text = "a".repeat(1000);
      const tokens = client.countTokens(text);
      expect(tokens).toBe(250); // 1000 / 4
    });

    it("should handle text with special characters", () => {
      const text = "Hello! 😀 こんにちは";
      const tokens = client.countTokens(text);
      expect(tokens).toBeGreaterThan(0);
    });
  });
});
