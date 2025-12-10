// Retry configuration and logic for LLM operations

import { isRetryableError } from "../errors/handler.js";

/**
 * Retry configuration
 */
export interface RetryConfig {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryableErrors: string[];
}

/**
 * Default retry configuration
 */
export const defaultRetryConfig: RetryConfig = {
  maxAttempts: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
  retryableErrors: [
    "ECONNRESET",
    "ETIMEDOUT",
    "ECONNREFUSED",
    "ENOTFOUND",
    "ENETUNREACH",
    "EAI_AGAIN",
    "rate_limit_exceeded",
    "LLM_PROVIDER_ERROR",
    "LLM_TIMEOUT",
    "SERVICE_UNAVAILABLE",
  ],
};

/**
 * Calculate exponential backoff delay
 */
export function calculateBackoff(
  attempt: number,
  config: RetryConfig = defaultRetryConfig
): number {
  const delay = config.initialDelay * Math.pow(config.backoffMultiplier, attempt - 1);
  return Math.min(delay, config.maxDelay);
}

/**
 * Add jitter to delay to prevent thundering herd
 */
export function addJitter(delay: number, jitterFactor = 0.1): number {
  const jitter = delay * jitterFactor * Math.random();
  return Math.floor(delay + jitter);
}

/**
 * Sleep for a specified duration
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry options
 */
export interface RetryOptions {
  config?: Partial<RetryConfig>;
  onRetry?: (error: Error, attempt: number, delay: number) => void;
}

/**
 * Execute a function with retry logic and exponential backoff
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const config: RetryConfig = {
    ...defaultRetryConfig,
    ...options.config,
  };

  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if error is retryable
      const shouldRetry = isRetryableError(error) ||
        config.retryableErrors.some((code) => {
          if (!lastError) return false;
          if (lastError.message.includes(code)) return true;
          if (typeof error === "object" && error !== null && "code" in error) {
            return (error as { code: string }).code === code;
          }
          return false;
        });

      // Don't retry if we've exhausted attempts or error is not retryable
      if (attempt >= config.maxAttempts || !shouldRetry) {
        throw lastError;
      }

      // Calculate delay with jitter
      const baseDelay = calculateBackoff(attempt, config);
      const delay = addJitter(baseDelay);

      // Call retry callback if provided
      if (options.onRetry) {
        options.onRetry(lastError, attempt, delay);
      }

      // Wait before retrying
      await sleep(delay);
    }
  }

  // Should never reach here, but TypeScript needs this
  throw lastError ?? new Error("Retry failed");
}

/**
 * BullMQ job options with retry configuration
 */
export const bullMQRetryOptions = {
  attempts: defaultRetryConfig.maxAttempts,
  backoff: {
    type: "exponential" as const,
    delay: defaultRetryConfig.initialDelay,
  },
  removeOnComplete: 100,
  removeOnFail: 1000,
};
