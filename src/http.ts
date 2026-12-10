// One GET with retries. The README gives the rules.
import { isRetryable, retryDelay } from "./backoff";
import { HttpError, type Sleep } from "./types";

export interface RetryOptions {
  sleep: Sleep;
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

/** The parsed JSON body of a 2xx answer, and how many retries it took to get it. */
export interface GetResult {
  body: unknown;
  retries: number;
}

/**
 * Build me. GETs `url` with fetch and returns its JSON body.
 *
 * Hints:
 * - A 2xx answer: return { body: await response.json(), retries }.
 * - 429 or 5xx (isRetryable), or fetch itself throwing (a dropped connection): wait
 *   retryDelay(...) with the injected sleep, then try again, at most maxRetries times. Read the
 *   Retry-After header with response.headers.get("retry-after").
 * - Out of retries: throw new HttpError(status) for the last status, or rethrow the network error.
 * - Any other status (400, 401, 404...): throw new HttpError(status) at once, without retrying.
 */
export async function getWithRetry(url: string, options: RetryOptions): Promise<GetResult> {
  throw new Error("getWithRetry isn't built yet");
}
