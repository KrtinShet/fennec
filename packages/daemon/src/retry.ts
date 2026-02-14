export type { RetryConfig, RetryState } from "./retry.types.js";
import type { RetryConfig, RetryState } from "./retry.types.js";

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  baseDelayMs: 1000,
  maxDelayMs: 60000,
  maxAttempts: 10,
  backoffMultiplier: 1.3,
  jitterFactor: 0.3,
};

/**
 * Exponential backoff with jitter for retrying failed operations.
 */
export class RetryBackoff {
  private retryState: RetryState = {
    attempt: 0,
    lastAttemptTime: 0,
  };

  constructor(private config: RetryConfig = DEFAULT_RETRY_CONFIG) {}

  /** Calculate the next delay with exponential backoff and jitter */
  private getRetryDelay(attempt: number): number {
    const exponentialDelay = Math.min(
      this.config.baseDelayMs *
        Math.pow(this.config.backoffMultiplier, attempt - 1),
      this.config.maxDelayMs,
    );
    const jitter = exponentialDelay * this.config.jitterFactor * Math.random();
    return Math.floor(exponentialDelay + jitter);
  }

  get retryAttempt(): number {
    return this.retryState.attempt;
  }

  /** Reset retry state after a successful operation */
  reset(): void {
    this.retryState = { attempt: 0, lastAttemptTime: 0 };
  }

  /** Increment the retry attempt counter */
  increment(): void {
    this.retryState.attempt++;
    this.retryState.lastAttemptTime = Date.now();
  }

  /** Returns the delay in ms before next retry, or null if max attempts reached */
  retryIn(): number | null {
    if (this.retryState.attempt === 0) return null;
    if (this.retryState.attempt >= this.config.maxAttempts) return null;
    return this.getRetryDelay(this.retryState.attempt);
  }
}
