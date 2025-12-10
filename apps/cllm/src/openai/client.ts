import { ValidationError } from "@chatmq/shared";

import { CircuitBreaker, parseOpenAIError } from "../errors/handler.js";
import { withRetry } from "../queue/retry.js";

import { streamChatCompletion, type StreamOptions } from "./streaming.js";
import type {
  ChatRequest,
  ChatResponse,
  Model,
  ModelsListResponse,
  OpenAIConfig,
} from "./types.js";

export class OpenAIClient {
  private config: OpenAIConfig;
  private circuitBreaker: CircuitBreaker;

  constructor(config: OpenAIConfig) {
    this.config = config;

    // Validate base URL
    if (!this.config.baseUrl) {
      throw new ValidationError("OpenAI base URL is required");
    }

    // Ensure base URL ends with a slash
    if (!this.config.baseUrl.endsWith("/")) {
      this.config.baseUrl += "/";
    }

    // Initialize circuit breaker
    this.circuitBreaker = new CircuitBreaker({
      failureThreshold: 5,
      resetTimeout: 60000,
      halfOpenRequests: 3,
    });
  }

  /**
   * Send a chat completion request to the OpenAI-compatible API
   */
  async chatCompletion(request: ChatRequest): Promise<ChatResponse> {
    // Validate request
    if (!request.messages || request.messages.length === 0) {
      throw new ValidationError("Messages array cannot be empty");
    }

    if (!request.model) {
      throw new ValidationError("Model is required");
    }

    // Wrap with circuit breaker and retry logic
    return this.circuitBreaker.execute(() =>
      withRetry(
        () => this.executeChatCompletion(request),
        {
          onRetry: (error, attempt, delay) => {
            console.warn(
              `[OpenAI] Retry attempt ${attempt} after ${delay}ms due to error: ${error.message}`
            );
          },
        }
      )
    );
  }

  /**
   * Execute the actual chat completion request
   */
  private async executeChatCompletion(request: ChatRequest): Promise<ChatResponse> {
    const url = new URL("chat/completions", this.config.baseUrl);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (this.config.apiKey) {
        headers["Authorization"] = `Bearer ${this.config.apiKey}`;
      }

      const response = await fetch(url.toString(), {
        method: "POST",
        headers,
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Unknown error");

        // Parse and throw LLM-specific error
        throw parseOpenAIError(
          new Error(`HTTP ${response.status}: ${response.statusText}`),
          {
            status: response.status,
            body: errorBody,
            url: url.toString(),
          }
        );
      }

      const data = (await response.json()) as ChatResponse;

      // Validate response structure
      if (!data.id || !data.choices || !Array.isArray(data.choices)) {
        throw parseOpenAIError(
          new Error("Invalid response structure"),
          { response: data }
        );
      }

      return data;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw parseOpenAIError(
            new Error(`Request timeout after ${this.config.timeout}ms`),
            { timeout: this.config.timeout }
          );
        }

        // Re-throw LLMError and AppError instances
        if ("code" in error && "statusCode" in error) {
          throw error;
        }

        // Parse and wrap other errors
        throw parseOpenAIError(error, {
          url: url.toString(),
        });
      }

      // Wrap non-Error exceptions
      throw parseOpenAIError(
        new Error(String(error)),
        { url: url.toString() }
      );
    }
  }

  /**
   * List available models from the OpenAI-compatible API
   */
  async listModels(): Promise<Model[]> {
    // Wrap with circuit breaker and retry logic
    return this.circuitBreaker.execute(() =>
      withRetry(
        () => this.executeListModels(),
        {
          onRetry: (error, attempt, delay) => {
            console.warn(
              `[OpenAI] Retry attempt ${attempt} for listModels after ${delay}ms due to error: ${error.message}`
            );
          },
        }
      )
    );
  }

  /**
   * Execute the actual list models request
   */
  private async executeListModels(): Promise<Model[]> {
    const url = new URL("models", this.config.baseUrl);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (this.config.apiKey) {
        headers["Authorization"] = `Bearer ${this.config.apiKey}`;
      }

      const response = await fetch(url.toString(), {
        method: "GET",
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Unknown error");
        throw parseOpenAIError(
          new Error(`HTTP ${response.status}: ${response.statusText}`),
          {
            status: response.status,
            body: errorBody,
            url: url.toString(),
          }
        );
      }

      const data = (await response.json()) as ModelsListResponse;

      // Validate response structure
      if (!data.data || !Array.isArray(data.data)) {
        throw parseOpenAIError(
          new Error("Invalid models response structure"),
          { response: data }
        );
      }

      return data.data;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw parseOpenAIError(
            new Error(`Request timeout after ${this.config.timeout}ms`),
            { timeout: this.config.timeout }
          );
        }

        // Re-throw LLMError and AppError instances
        if ("code" in error && "statusCode" in error) {
          throw error;
        }

        // Parse and wrap other errors
        throw parseOpenAIError(error, {
          url: url.toString(),
        });
      }

      // Wrap non-Error exceptions
      throw parseOpenAIError(
        new Error(String(error)),
        { url: url.toString() }
      );
    }
  }

  /**
   * Stream chat completion with real-time token delivery
   */
  async streamChatCompletion(request: ChatRequest, options: StreamOptions): Promise<void> {
    // Validate request
    if (!request.messages || request.messages.length === 0) {
      throw new ValidationError("Messages array cannot be empty");
    }

    if (!request.model) {
      throw new ValidationError("Model is required");
    }

    return streamChatCompletion(request, options, {
      baseUrl: this.config.baseUrl,
      apiKey: this.config.apiKey,
      timeout: this.config.timeout,
    });
  }

  /**
   * Count tokens in a message (simplified approximation)
   * In production, use a proper tokenizer like tiktoken
   */
  countTokens(text: string): number {
    // Rough approximation: 1 token ≈ 4 characters
    // This is a placeholder - real implementation should use tiktoken
    return Math.ceil(text.length / 4);
  }
}
