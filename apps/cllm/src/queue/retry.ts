// Retry configuration and logic for LLM operations
// Re-exports shared retry utilities and adds LLM/BullMQ-specific configuration

import {
  withRetry,
  calculateBackoff,
  addJitter,
  sleep,
  defaultRetryConfig,
  type RetryConfig,
  type RetryOptions,
} from "@chatmq/shared";

import { isRetryableError } from "../errors/handler.js";

// Re-export shared utilities for backwards compatibility
export {
  withRetry,
  calculateBackoff,
  addJitter,
  sleep,
  defaultRetryConfig,
  type RetryConfig,
  type RetryOptions,
};

/**
 * LLM-specific retry configuration extending the shared defaults
 */
export const llmRetryConfig: RetryConfig = {
  ...defaultRetryConfig,
  retryableErrors: [
    ...defaultRetryConfig.retryableErrors,
    "rate_limit_exceeded",
    "LLM_PROVIDER_ERROR",
    "LLM_TIMEOUT",
  ],
};

/**
 * Execute a function with LLM-specific retry logic
 */
export async function withLLMRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  return withRetry(fn, {
    ...options,
    config: {
      ...llmRetryConfig,
      ...options.config,
    },
    isRetryable: options.isRetryable ?? isRetryableError,
  });
}

/**
 * BullMQ job options with retry configuration
 */
export const bullMQRetryOptions = {
  attempts: llmRetryConfig.maxAttempts,
  backoff: {
    type: "exponential" as const,
    delay: llmRetryConfig.initialDelay,
  },
  removeOnComplete: 100,
  removeOnFail: 1000,
};
