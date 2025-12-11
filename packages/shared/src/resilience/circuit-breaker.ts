// Circuit breaker for preventing cascading failures

import { ServiceUnavailableError } from "../errors.js";

/**
 * Circuit breaker states
 */
export type CircuitState = "closed" | "open" | "half-open";

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  /** Number of failures before opening the circuit */
  failureThreshold: number;
  /** Time in milliseconds before attempting to reset */
  resetTimeout: number;
  /** Number of successful requests needed to close from half-open */
  halfOpenRequests: number;
}

/**
 * Default circuit breaker configuration
 */
export const defaultCircuitBreakerConfig: CircuitBreakerConfig = {
  failureThreshold: 5,
  resetTimeout: 60000, // 1 minute
  halfOpenRequests: 3,
};

/**
 * Circuit breaker for preventing cascading failures
 *
 * The circuit breaker has three states:
 * - **closed**: Normal operation, requests pass through
 * - **open**: Requests fail immediately without calling the function
 * - **half-open**: A limited number of requests are allowed through to test recovery
 *
 * @example
 * ```ts
 * const breaker = new CircuitBreaker({ failureThreshold: 3 });
 *
 * async function makeRequest() {
 *   return breaker.execute(async () => {
 *     const response = await fetch("https://api.example.com");
 *     return response.json();
 *   });
 * }
 * ```
 */
export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime?: number;
  private readonly config: CircuitBreakerConfig;

  constructor(config: Partial<CircuitBreakerConfig> = {}) {
    this.config = {
      ...defaultCircuitBreakerConfig,
      ...config,
    };
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Check if circuit should transition to half-open
    if (this.state === "open" && this.shouldAttemptReset()) {
      this.state = "half-open";
      this.successCount = 0;
    }

    // Reject if circuit is open
    if (this.state === "open") {
      throw new ServiceUnavailableError("Circuit breaker is open", {
        failureCount: this.failureCount,
        lastFailureTime: this.lastFailureTime,
        resetTimeout: this.config.resetTimeout,
      });
    }

    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  /**
   * Record a successful execution
   */
  recordSuccess(): void {
    this.failureCount = 0;

    if (this.state === "half-open") {
      this.successCount++;
      if (this.successCount >= this.config.halfOpenRequests) {
        this.state = "closed";
        this.successCount = 0;
      }
    }
  }

  /**
   * Record a failed execution
   */
  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.config.failureThreshold) {
      this.state = "open";
    }
  }

  /**
   * Check if enough time has passed to attempt reset
   */
  private shouldAttemptReset(): boolean {
    if (!this.lastFailureTime) {
      return false;
    }

    const timeSinceLastFailure = Date.now() - this.lastFailureTime;
    return timeSinceLastFailure >= this.config.resetTimeout;
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Get failure count
   */
  getFailureCount(): number {
    return this.failureCount;
  }

  /**
   * Get success count (only meaningful in half-open state)
   */
  getSuccessCount(): number {
    return this.successCount;
  }

  /**
   * Get time since last failure in milliseconds
   */
  getTimeSinceLastFailure(): number | undefined {
    if (!this.lastFailureTime) {
      return undefined;
    }
    return Date.now() - this.lastFailureTime;
  }

  /**
   * Reset circuit breaker manually
   */
  reset(): void {
    this.state = "closed";
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = undefined;
  }
}
