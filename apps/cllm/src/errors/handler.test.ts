// Unit tests for error handling utilities

import { ServiceUnavailableError, ValidationError } from "@chatmq/shared";
import { describe, it, expect, jest, beforeEach } from "@jest/globals";

import {
  LLMError,
  LLMErrorCode,
  formatErrorForClient,
  isRetryableError,
  parseOpenAIError,
  CircuitBreaker,
} from "./handler.js";

describe("LLMError", () => {
  it("should create an LLMError with retryable flag", () => {
    const error = new LLMError(
      LLMErrorCode.RATE_LIMITED,
      "Rate limit exceeded",
      true,
      { limit: 100 }
    );

    expect(error.code).toBe("LLM_RATE_LIMITED");
    expect(error.message).toBe("Rate limit exceeded");
    expect(error.retryable).toBe(true);
    expect(error.statusCode).toBe(503);
    expect(error.context).toEqual({ limit: 100 });
  });

  it("should create non-retryable error with 400 status", () => {
    const error = new LLMError(
      LLMErrorCode.INVALID_REQUEST,
      "Invalid request",
      false
    );

    expect(error.retryable).toBe(false);
    expect(error.statusCode).toBe(400);
  });

  it("should serialize to JSON correctly", () => {
    const error = new LLMError(
      LLMErrorCode.TIMEOUT,
      "Request timeout",
      true
    );

    const json = error.toJSON();
    expect(json).toMatchObject({
      name: "LLMError",
      message: "Request timeout",
      code: "LLM_TIMEOUT",
      statusCode: 503,
      retryable: true,
    });
  });
});

describe("formatErrorForClient", () => {
  it("should format LLMError correctly", () => {
    const error = new LLMError(
      LLMErrorCode.RATE_LIMITED,
      "Rate limit exceeded",
      true
    );

    const formatted = formatErrorForClient(error);

    expect(formatted).toEqual({
      code: "LLM_RATE_LIMITED",
      message: "Rate limit exceeded",
      retryable: true,
      retryAfter: 60, // Default for rate limit
    });
  });

  it("should format AppError correctly", () => {
    const error = new ServiceUnavailableError("Service down");

    const formatted = formatErrorForClient(error);

    expect(formatted).toEqual({
      code: "SERVICE_UNAVAILABLE",
      message: "Service down",
      retryable: true,
      retryAfter: 5,
    });
  });

  it("should handle non-retryable AppError", () => {
    const error = new ValidationError("Invalid input");

    const formatted = formatErrorForClient(error);

    expect(formatted).toEqual({
      code: "VALIDATION_ERROR",
      message: "Invalid input",
      retryable: false,
      retryAfter: undefined,
    });
  });

  it("should format unknown error as generic", () => {
    const error = new Error("Something went wrong");

    const formatted = formatErrorForClient(error);

    expect(formatted).toEqual({
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
      retryable: false,
    });
  });

  it("should use retryAfter from error context", () => {
    const error = new LLMError(
      LLMErrorCode.RATE_LIMITED,
      "Rate limited",
      true,
      { retryAfter: 120 }
    );

    const formatted = formatErrorForClient(error);
    expect(formatted.retryAfter).toBe(120);
  });
});

describe("isRetryableError", () => {
  it("should detect retryable LLMError", () => {
    const error = new LLMError(
      LLMErrorCode.PROVIDER_ERROR,
      "Provider error",
      true
    );

    expect(isRetryableError(error)).toBe(true);
  });

  it("should detect non-retryable LLMError", () => {
    const error = new LLMError(
      LLMErrorCode.INVALID_REQUEST,
      "Invalid",
      false
    );

    expect(isRetryableError(error)).toBe(false);
  });

  it("should detect 5xx errors as retryable", () => {
    const error = new ServiceUnavailableError("Service down");
    expect(isRetryableError(error)).toBe(true);
  });

  it("should detect 4xx errors as non-retryable", () => {
    const error = new ValidationError("Invalid");
    expect(isRetryableError(error)).toBe(false);
  });

  it("should detect network errors as retryable", () => {
    const error = new Error("ECONNRESET");
    expect(isRetryableError(error)).toBe(true);
  });

  it("should handle error with code property", () => {
    const error = Object.assign(new Error("Network error"), { code: "ETIMEDOUT" });
    expect(isRetryableError(error)).toBe(true);
  });

  it("should return false for non-retryable errors", () => {
    const error = new Error("Random error");
    expect(isRetryableError(error)).toBe(false);
  });
});

describe("parseOpenAIError", () => {
  it("should parse rate limit error", () => {
    const error = new Error("Rate limit exceeded");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_RATE_LIMITED");
    expect(parsed.retryable).toBe(true);
  });

  it("should parse 429 status as rate limit", () => {
    const error = new Error("HTTP 429: Too Many Requests");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_RATE_LIMITED");
  });

  it("should parse context length error", () => {
    const error = new Error("Context length exceeded maximum");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_CONTEXT_TOO_LONG");
    expect(parsed.retryable).toBe(false);
  });

  it("should parse timeout error", () => {
    const error = new Error("Request timed out");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_TIMEOUT");
    expect(parsed.retryable).toBe(true);
  });

  it("should parse invalid request error", () => {
    const error = new Error("Invalid request: missing model");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_INVALID_REQUEST");
    expect(parsed.retryable).toBe(false);
  });

  it("should parse 400 status as invalid request", () => {
    const error = new Error("HTTP 400: Bad Request");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_INVALID_REQUEST");
  });

  it("should handle network errors", () => {
    const error = new Error("ECONNRESET");
    const parsed = parseOpenAIError(error);

    expect(parsed.code).toBe("LLM_PROVIDER_ERROR");
    expect(parsed.retryable).toBe(true);
  });

  it("should include context in parsed error", () => {
    const error = new Error("Some error");
    const context = { url: "http://example.com", status: 500 };
    const parsed = parseOpenAIError(error, context);

    expect(parsed.context).toEqual(context);
  });

  it("should handle non-Error objects", () => {
    const parsed = parseOpenAIError("string error");

    expect(parsed.code).toBe("LLM_PROVIDER_ERROR");
    expect(parsed.message).toBe("string error");
  });
});

describe("CircuitBreaker", () => {
  let circuitBreaker: CircuitBreaker;

  beforeEach(() => {
    circuitBreaker = new CircuitBreaker({
      failureThreshold: 3,
      resetTimeout: 1000,
      halfOpenRequests: 2,
    });
  });

  it("should start in closed state", () => {
    expect(circuitBreaker.getState()).toBe("closed");
  });

  it("should execute function successfully", async () => {
    const fn = jest.fn<() => Promise<string>>().mockResolvedValue("success");
    const result = await circuitBreaker.execute(fn);

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(circuitBreaker.getState()).toBe("closed");
  });

  it("should record failures and open circuit", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Execute until circuit opens
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow("fail");
    }

    expect(circuitBreaker.getState()).toBe("open");
    expect(circuitBreaker.getFailureCount()).toBe(3);
  });

  it("should reject immediately when circuit is open", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Open the circuit
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    }

    // Should reject without calling function
    fn.mockClear();
    await expect(circuitBreaker.execute(fn)).rejects.toThrow("Circuit breaker is open");
    expect(fn).not.toHaveBeenCalled();
  });

  it("should transition to half-open after timeout", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Open the circuit
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    }

    expect(circuitBreaker.getState()).toBe("open");

    // Wait for reset timeout
    await new Promise((resolve) => setTimeout(resolve, 1100));

    // Next call should transition to half-open
    fn.mockResolvedValue("success");
    await circuitBreaker.execute(fn);

    expect(circuitBreaker.getState()).toBe("half-open");
  });

  it("should close circuit after successful half-open requests", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Open the circuit
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    }

    // Wait for reset timeout
    await new Promise((resolve) => setTimeout(resolve, 1100));

    // Execute successful requests in half-open state
    fn.mockResolvedValue("success");
    await circuitBreaker.execute(fn);
    expect(circuitBreaker.getState()).toBe("half-open");

    await circuitBreaker.execute(fn);
    expect(circuitBreaker.getState()).toBe("closed");
  });

  it("should reopen circuit if half-open request fails", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Open the circuit
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    }

    // Wait for reset timeout
    await new Promise((resolve) => setTimeout(resolve, 1100));

    // Fail in half-open state
    await expect(circuitBreaker.execute(fn)).rejects.toThrow("fail");
    expect(circuitBreaker.getState()).toBe("open");
  });

  it("should reset failure count on success", async () => {
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("fail"))
      .mockResolvedValue("success");

    await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    expect(circuitBreaker.getFailureCount()).toBe(1);

    await circuitBreaker.execute(fn);
    expect(circuitBreaker.getFailureCount()).toBe(0);
  });

  it("should allow manual reset", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Open the circuit
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    }

    expect(circuitBreaker.getState()).toBe("open");

    // Manual reset
    circuitBreaker.reset();

    expect(circuitBreaker.getState()).toBe("closed");
    expect(circuitBreaker.getFailureCount()).toBe(0);
  });

  it("should throw LLMError when circuit is open", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("fail"));

    // Open the circuit
    for (let i = 0; i < 3; i++) {
      await expect(circuitBreaker.execute(fn)).rejects.toThrow();
    }

    // Should throw LLMError with CIRCUIT_OPEN code
    await expect(circuitBreaker.execute(fn)).rejects.toThrow(LLMError);
    await expect(circuitBreaker.execute(fn)).rejects.toMatchObject({
      code: "LLM_CIRCUIT_OPEN",
      retryable: true,
    });
  });
});
