/**
 * Configuration for exponential backoff retry strategy.
 */
export interface RetryConfig {
  /** Base delay in ms before first retry */
  baseDelayMs: number;
  /** Maximum delay cap in ms */
  maxDelayMs: number;
  /** Maximum number of retry attempts */
  maxAttempts: number;
  /** Exponential backoff multiplier */
  backoffMultiplier: number;
  /** Jitter factor (0-1) to prevent thundering herd */
  jitterFactor: number;
}

/**
 * Internal state tracking retry attempts.
 */
export interface RetryState {
  attempt: number;
  lastAttemptTime: number;
}
