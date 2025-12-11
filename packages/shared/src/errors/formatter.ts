// Shared error formatting utilities

import { AppError } from "../errors.js";

/**
 * Standard formatted error for client responses
 */
export interface FormattedError {
  /** Error code */
  code: string;
  /** Human-readable error message */
  message: string;
}

/**
 * Extended formatted error with retry information
 */
export interface FormattedErrorWithRetry extends FormattedError {
  /** Whether the client should retry the request */
  retryable: boolean;
  /** Suggested time to wait before retrying (in seconds) */
  retryAfter?: number;
}

/**
 * Format an error for client response
 *
 * @param error - The error to format
 * @param defaultCode - Default error code if none is present on the error
 * @returns Formatted error object
 *
 * @example
 * ```ts
 * try {
 *   await someOperation();
 * } catch (error) {
 *   const formatted = formatError(error, "OPERATION_FAILED");
 *   response.status(500).json(formatted);
 * }
 * ```
 */
export function formatError(
  error: unknown,
  defaultCode = "INTERNAL_SERVER_ERROR"
): FormattedError {
  if (error instanceof AppError) {
    return {
      code: error.code,
      message: error.message,
    };
  }

  if (error instanceof Error) {
    const errorWithCode = error as Error & { code?: string };
    return {
      code: errorWithCode.code || defaultCode,
      message: error.message,
    };
  }

  return {
    code: defaultCode,
    message: String(error),
  };
}

/**
 * Format an error with retry information for client response
 *
 * @param error - The error to format
 * @param defaultCode - Default error code if none is present on the error
 * @returns Formatted error object with retry information
 */
export function formatErrorWithRetry(
  error: unknown,
  defaultCode = "INTERNAL_SERVER_ERROR"
): FormattedErrorWithRetry {
  const base = formatError(error, defaultCode);

  if (error instanceof AppError) {
    const retryable = error.statusCode >= 500;
    return {
      ...base,
      retryable,
      retryAfter: retryable ? getRetryAfter(error) : undefined,
    };
  }

  // Default: 5xx-like errors are retryable
  const retryable = isLikelyRetryable(error);
  return {
    ...base,
    retryable,
    retryAfter: retryable ? 5 : undefined,
  };
}

/**
 * Check if an error is likely retryable based on common patterns
 */
function isLikelyRetryable(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();
  const retryablePatterns = [
    "timeout",
    "econnreset",
    "econnrefused",
    "enetunreach",
    "service unavailable",
    "503",
    "502",
    "504",
  ];

  return retryablePatterns.some((pattern) => message.includes(pattern));
}

/**
 * Get suggested retry delay based on error type
 */
function getRetryAfter(error: AppError): number {
  // Check if retry-after is in context
  if (error.context?.retryAfter) {
    return Number(error.context.retryAfter);
  }

  // Default delays based on status code
  switch (error.statusCode) {
    case 429: // Rate limited
      return 60;
    case 503: // Service unavailable
      return 30;
    case 504: // Gateway timeout
      return 10;
    default:
      return 5;
  }
}

/**
 * Create a standardized error response object
 *
 * @param success - Whether the operation succeeded
 * @param error - The error if operation failed
 * @param data - The data if operation succeeded
 */
export function createErrorResponse<T>(
  success: boolean,
  error?: FormattedError,
  data?: T
): { success: boolean; data?: T; error?: FormattedError } {
  if (success) {
    return { success, data };
  }
  return { success, error };
}
