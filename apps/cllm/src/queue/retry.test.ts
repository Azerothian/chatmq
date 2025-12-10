// Unit tests for retry logic

import { describe, it, expect, jest, beforeEach } from "@jest/globals";

import { LLMError, LLMErrorCode } from "../errors/handler.js";

import {
  calculateBackoff,
  addJitter,
  withRetry,
  defaultRetryConfig,
  type RetryConfig,
} from "./retry.js";

describe("calculateBackoff", () => {
  it("should calculate exponential backoff", () => {
    const config: RetryConfig = {
      maxAttempts: 3,
      initialDelay: 1000,
      maxDelay: 30000,
      backoffMultiplier: 2,
      retryableErrors: [],
    };

    expect(calculateBackoff(1, config)).toBe(1000); // 1000 * 2^0
    expect(calculateBackoff(2, config)).toBe(2000); // 1000 * 2^1
    expect(calculateBackoff(3, config)).toBe(4000); // 1000 * 2^2
    expect(calculateBackoff(4, config)).toBe(8000); // 1000 * 2^3
  });

  it("should cap at maxDelay", () => {
    const config: RetryConfig = {
      maxAttempts: 10,
      initialDelay: 1000,
      maxDelay: 5000,
      backoffMultiplier: 2,
      retryableErrors: [],
    };

    expect(calculateBackoff(10, config)).toBe(5000); // Capped at maxDelay
  });

  it("should use default config", () => {
    expect(calculateBackoff(1)).toBe(1000);
    expect(calculateBackoff(2)).toBe(2000);
    expect(calculateBackoff(3)).toBe(4000);
  });

  it("should handle different backoff multipliers", () => {
    const config: RetryConfig = {
      maxAttempts: 3,
      initialDelay: 100,
      maxDelay: 10000,
      backoffMultiplier: 3,
      retryableErrors: [],
    };

    expect(calculateBackoff(1, config)).toBe(100);  // 100 * 3^0
    expect(calculateBackoff(2, config)).toBe(300);  // 100 * 3^1
    expect(calculateBackoff(3, config)).toBe(900);  // 100 * 3^2
  });
});

describe("addJitter", () => {
  it("should add jitter to delay", () => {
    const delay = 1000;
    const jittered = addJitter(delay, 0.1);

    expect(jittered).toBeGreaterThanOrEqual(delay);
    expect(jittered).toBeLessThanOrEqual(delay + delay * 0.1);
  });

  it("should return integer", () => {
    const jittered = addJitter(1000);
    expect(Number.isInteger(jittered)).toBe(true);
  });

  it("should handle zero jitter factor", () => {
    const delay = 1000;
    const jittered = addJitter(delay, 0);

    expect(jittered).toBe(delay);
  });

  it("should add jitter with custom factor", () => {
    const delay = 1000;
    const jittered = addJitter(delay, 0.5);

    expect(jittered).toBeGreaterThanOrEqual(delay);
    expect(jittered).toBeLessThanOrEqual(delay + delay * 0.5);
  });
});

describe("withRetry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should succeed on first attempt", async () => {
    const fn = jest.fn<() => Promise<string>>().mockResolvedValue("success");

    const result = await withRetry(fn);

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("should retry on retryable error", async () => {
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockResolvedValue("success");

    const onRetry = jest.fn();

    const result = await withRetry(fn, { onRetry });

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("should retry up to maxAttempts", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("ETIMEDOUT"));

    await expect(
      withRetry(fn, {
        config: { ...defaultRetryConfig, maxAttempts: 3 },
      })
    ).rejects.toThrow("ETIMEDOUT");

    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("should not retry non-retryable errors", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("Invalid input"));

    await expect(withRetry(fn)).rejects.toThrow("Invalid input");

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("should retry LLMError with retryable flag", async () => {
    const error = new LLMError(
      LLMErrorCode.PROVIDER_ERROR,
      "Provider error",
      true
    );

    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValue("success");

    const result = await withRetry(fn);

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("should not retry non-retryable LLMError", async () => {
    const error = new LLMError(
      LLMErrorCode.INVALID_REQUEST,
      "Invalid",
      false
    );

    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(error);

    await expect(withRetry(fn)).rejects.toThrow(error);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("should call onRetry callback with correct parameters", async () => {
    const error = new Error("ECONNRESET");
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValue("success");

    const onRetry = jest.fn();

    await withRetry(fn, { onRetry });

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledWith(
      error,
      1,
      expect.any(Number)
    );
  });

  it("should retry on configured error codes", async () => {
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("rate_limit_exceeded"))
      .mockResolvedValue("success");

    const result = await withRetry(fn);

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("should use custom retry config", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(new Error("CUSTOM_ERROR"));

    const config = {
      maxAttempts: 5,
      initialDelay: 100,
      maxDelay: 1000,
      backoffMultiplier: 2,
      retryableErrors: ["CUSTOM_ERROR"],
    };

    await expect(withRetry(fn, { config })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(5);
  });

  it("should handle error with code property", async () => {
    const error = Object.assign(new Error("Network error"), { code: "ECONNRESET" });
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValue("success");

    const result = await withRetry(fn);

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("should handle non-Error thrown values", async () => {
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue("string error");

    await expect(withRetry(fn)).rejects.toThrow("string error");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("should apply exponential backoff between retries", async () => {
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockResolvedValue("success");

    const onRetry = jest.fn();
    const startTime = Date.now();

    await withRetry(fn, {
      config: {
        maxAttempts: 3,
        initialDelay: 10, // Small delay for testing
        maxDelay: 100,
        backoffMultiplier: 2,
        retryableErrors: [],
      },
      onRetry,
    });

    const duration = Date.now() - startTime;

    // Should take at least initial delay (with some margin)
    expect(duration).toBeGreaterThanOrEqual(10);
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("should retry based on error message containing code", async () => {
    const fn = jest.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("Connection failed: ECONNREFUSED"))
      .mockResolvedValue("success");

    const result = await withRetry(fn);

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
