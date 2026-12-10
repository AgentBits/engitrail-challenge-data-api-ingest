// When to retry, and how long to wait first. The README gives the rules.

export interface BackoffOptions {
  baseDelayMs: number;
  maxDelayMs: number;
}

/**
 * Build me. True for 429 and every 5xx status (500 to 599); false for everything else.
 */
export function isRetryable(status: number): boolean {
  throw new Error("isRetryable isn't built yet");
}

/**
 * Build me. How long to wait before retry number `retry` (1 for the first retry).
 *
 * Hints:
 * - If `retryAfter` is a whole number of seconds (only digits, like "3" or "0"), wait that many
 *   seconds (in milliseconds).
 * - Otherwise (null, "soon", a date, "1.5"), wait baseDelayMs * 2^(retry - 1).
 * - Either way, never more than maxDelayMs.
 */
export function retryDelay(
  retry: number,
  retryAfter: string | null,
  options: BackoffOptions,
): number {
  throw new Error("retryDelay isn't built yet");
}
