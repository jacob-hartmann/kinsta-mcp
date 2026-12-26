/**
 * Shared constants.
 */

export const KINSTA_API_BASE_URL = "https://api.kinsta.com/v2";

/** Timeout for one API request attempt. */
export const FETCH_TIMEOUT_MS = 30_000;

/** Retries after the first attempt, for errors that are safe to repeat. */
export const MAX_RETRIES = 2;

/** A longer Retry-After is returned to the caller instead of being waited out. */
export const MAX_RETRY_WAIT_MS = 30_000;
