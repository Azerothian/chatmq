// Retry utilities with exponential backoff

/**
 * Retry configuration
 */
export interface RetryConfig {
  /** Maximum number of retry attempts */
  maxAttempts: number;
  /** Initial delay in milliseconds */
  initialDelay: number;
  /** Maximum delay in milliseconds */
  maxDelay: number;
  /** Multiplier for exponential backoff */
  backoffMultiplier: number;
  /** Error codes/messages that are retryable */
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
  const delay =
    config.initialDelay * Math.pow(config.backoffMultiplier, attempt - 1);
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
  /** Partial retry configuration to override defaults */
  config?: Partial<RetryConfig>;
  /** Callback invoked on each retry */
  onRetry?: (error: Error, attempt: number, delay: number) => void;
  /** Custom function to determine if error is retryable */
  isRetryable?: (error: unknown) => boolean;
}

/**
 * Check if an error is retryable based on config
 */
export function isRetryableError(
  error: unknown,
  config: RetryConfig = defaultRetryConfig
): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const errorWithCode = error as Error & { code?: string };

  // Check error code
  if (
    errorWithCode.code &&
    config.retryableErrors.includes(errorWithCode.code)
  ) {
    return true;
  }

  // Check error message
  return config.retryableErrors.some((code) => error.message.includes(code));
}

/**
 * Execute a function with retry logic and exponential backoff
 *
 * @example
 * ```ts
 * const result = await withRetry(
 *   () => fetch("https://api.example.com/data"),
 *   {
 *     config: { maxAttempts: 5 },
 *     onRetry: (error, attempt, delay) => {
 *       console.log(`Retry attempt ${attempt} after ${delay}ms`);
 *     },
 *   }
 * );
 * ```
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
      const shouldRetry =
        options.isRetryable?.(error) ?? isRetryableError(error, config);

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
