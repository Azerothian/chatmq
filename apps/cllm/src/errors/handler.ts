// Error handling utilities for LLM operations

import { AppError } from "@chatmq/shared";

// Re-export the shared CircuitBreaker for backwards compatibility
export {
  CircuitBreaker,
  type CircuitState,
  type CircuitBreakerConfig,
} from "@chatmq/shared";

/**
 * LLM-specific error codes
 */
export enum LLMErrorCode {
  PROVIDER_ERROR = "LLM_PROVIDER_ERROR",
  RATE_LIMITED = "LLM_RATE_LIMITED",
  CONTEXT_TOO_LONG = "LLM_CONTEXT_TOO_LONG",
  INVALID_REQUEST = "LLM_INVALID_REQUEST",
  TOOL_EXECUTION_FAILED = "LLM_TOOL_FAILED",
  TIMEOUT = "LLM_TIMEOUT",
  CIRCUIT_OPEN = "LLM_CIRCUIT_OPEN",
}

/**
 * LLM-specific error class
 */
export class LLMError extends AppError {
  public readonly retryable: boolean;

  constructor(
    code: LLMErrorCode,
    message: string,
    retryable: boolean,
    context?: Record<string, unknown>
  ) {
    super(message, code, retryable ? 503 : 400, context);
    this.retryable = retryable;
  }

  override toJSON() {
    return {
      ...super.toJSON(),
      retryable: this.retryable,
    };
  }
}

/**
 * Client-facing error format
 */
export interface ClientError {
  code: string;
  message: string;
  retryable: boolean;
  retryAfter?: number;
}

/**
 * Format error for client consumption
 */
export function formatErrorForClient(error: Error): ClientError {
  if (error instanceof LLMError) {
    return {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      retryAfter: error.retryable ? calculateRetryDelay(error) : undefined,
    };
  }

  if (error instanceof AppError) {
    const retryable = error.statusCode >= 500;
    return {
      code: error.code,
      message: error.message,
      retryable,
      retryAfter: retryable ? 5 : undefined,
    };
  }

  return {
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred",
    retryable: false,
  };
}

/**
 * Calculate retry delay based on error type
 */
function calculateRetryDelay(error: LLMError): number {
  // Extract retry-after from context if available
  if (error.context?.retryAfter) {
    return Number(error.context.retryAfter);
  }

  // Default delays by error type
  switch (error.code) {
    case LLMErrorCode.RATE_LIMITED:
      return 60; // 1 minute
    case LLMErrorCode.PROVIDER_ERROR:
      return 5; // 5 seconds
    case LLMErrorCode.TIMEOUT:
      return 10; // 10 seconds
    case LLMErrorCode.CIRCUIT_OPEN:
      return 30; // 30 seconds
    default:
      return 5;
  }
}

/**
 * Classify errors as retryable or not
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof LLMError) {
    return error.retryable;
  }

  if (error instanceof AppError) {
    // 5xx errors are generally retryable
    return error.statusCode >= 500;
  }

  if (error instanceof Error) {
    // Network errors are retryable
    const networkErrors = [
      "ECONNRESET",
      "ETIMEDOUT",
      "ECONNREFUSED",
      "ENOTFOUND",
      "ENETUNREACH",
      "EAI_AGAIN",
    ];

    return networkErrors.some(
      (code) =>
        error.message.includes(code) || ("code" in error && error.code === code)
    );
  }

  return false;
}

/**
 * Parse OpenAI API errors and convert to LLMError
 */
export function parseOpenAIError(
  error: unknown,
  context?: Record<string, unknown>
): LLMError {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Rate limit errors
    if (message.includes("rate limit") || message.includes("429")) {
      return new LLMError(
        LLMErrorCode.RATE_LIMITED,
        "Rate limit exceeded",
        true,
        context
      );
    }

    // Context length errors
    if (
      message.includes("context length") ||
      message.includes("maximum context") ||
      message.includes("token limit")
    ) {
      return new LLMError(
        LLMErrorCode.CONTEXT_TOO_LONG,
        "Context length exceeds model limit",
        false,
        context
      );
    }

    // Timeout errors
    if (message.includes("timeout") || message.includes("timed out")) {
      return new LLMError(LLMErrorCode.TIMEOUT, error.message, true, context);
    }

    // Invalid request errors
    if (
      message.includes("invalid") ||
      message.includes("400") ||
      message.includes("bad request")
    ) {
      return new LLMError(
        LLMErrorCode.INVALID_REQUEST,
        error.message,
        false,
        context
      );
    }

    // Check for network errors
    if (isRetryableError(error)) {
      return new LLMError(
        LLMErrorCode.PROVIDER_ERROR,
        `Provider error: ${error.message}`,
        true,
        context
      );
    }
  }

  // Default to provider error
  return new LLMError(
    LLMErrorCode.PROVIDER_ERROR,
    error instanceof Error ? error.message : String(error),
    true,
    context
  );
}

// CircuitBreaker is now exported from @chatmq/shared
// Re-exported above for backwards compatibility
