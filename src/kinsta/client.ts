/**
 * Kinsta REST API client: auth, timeout, retries and error mapping.
 */

import { setTimeout as delay } from "node:timers/promises";
import {
  FETCH_TIMEOUT_MS,
  MAX_RETRIES,
  MAX_RETRY_WAIT_MS,
} from "../constants.js";
import { exchange, type HttpResponse } from "./http.js";
import {
  KinstaClientError,
  type KinstaConfig,
  type KinstaErrorCode,
} from "./types.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface RequestOptions {
  /** Path below the base URL, already URL-encoded. */
  path: string;
  method?: HttpMethod;
  query?: Record<string, string>;
  body?: unknown;
  /** Allows retries after gateway and network errors. GET always is. */
  idempotent?: boolean;
  signal?: AbortSignal | undefined;
}

type Sleep = (ms: number, signal?: AbortSignal) => Promise<unknown>;

const sleepFor: Sleep = (ms, signal) =>
  delay(ms, undefined, signal ? { signal } : {});

const GATEWAY_ERRORS = new Set([502, 503, 504]);

export class KinstaClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  readonly companyId: string;

  constructor(
    config: KinstaConfig,
    private readonly sleep: Sleep = sleepFor
  ) {
    this.apiKey = config.apiKey;
    this.companyId = config.companyId;
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
  }

  /**
   * Returns the parsed JSON body, or `{}` for an empty one.
   *
   * @throws {KinstaClientError}
   */
  async request(options: RequestOptions): Promise<unknown> {
    const { method = "GET", signal } = options;
    const idempotent = method === "GET" || options.idempotent === true;

    const url = new URL(`${this.baseUrl}${options.path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      url.searchParams.set(key, value);
    }
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
    };
    let body: string | undefined;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }

    for (let attempt = 0; ; attempt++) {
      const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
      let response: HttpResponse;
      try {
        response = await exchange({
          url,
          method,
          headers,
          body,
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
      } catch (err) {
        if (signal?.aborted) {
          throw new KinstaClientError("Request cancelled", "CANCELLED");
        }
        if (timeout.aborted) {
          throw new KinstaClientError("Request timed out", "TIMEOUT");
        }
        if (idempotent && attempt < MAX_RETRIES) {
          await this.sleep(backoff(attempt), signal);
          continue;
        }
        throw new KinstaClientError(
          `Network error: ${networkMessage(err)}`,
          "NETWORK_ERROR"
        );
      }

      const { status } = response;
      // 429 means the request was not processed, so any method may repeat it.
      const retryable =
        status === 429 || (idempotent && GATEWAY_ERRORS.has(status));
      if (retryable && attempt < MAX_RETRIES) {
        const wait = retryAfterMs(response.retryAfter) ?? backoff(attempt);
        if (wait <= MAX_RETRY_WAIT_MS) {
          await this.sleep(wait, signal);
          continue;
        }
      }
      return parse(response);
    }
  }
}

function backoff(attempt: number): number {
  return 1000 * 2 ** attempt;
}

/** Retry-After as delay seconds or an HTTP date. */
function retryAfterMs(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header);
  const ms = Number.isNaN(seconds)
    ? Date.parse(header) - Date.now()
    : seconds * 1000;
  return Number.isNaN(ms) ? undefined : Math.max(0, ms);
}

function networkMessage(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause instanceof Error ? ` (${err.cause.message})` : "";
  return `${err.message}${cause}`;
}

function parse({ status, text, retryAfter }: HttpResponse): unknown {
  let data: unknown;
  let isJson = true;
  try {
    data = text.trim() === "" ? {} : JSON.parse(text);
  } catch {
    isJson = false;
  }

  if (status >= 200 && status < 300) {
    if (isJson) return data;
    throw new KinstaClientError(
      "Received a non-JSON response from the Kinsta API",
      "UNKNOWN",
      status
    );
  }

  if (status >= 300 && status < 400) {
    throw new KinstaClientError(
      "The API answered with a redirect, which is not followed. Check KINSTA_API_BASE_URL.",
      "UNKNOWN",
      status
    );
  }

  const fields = (data ?? {}) as Record<string, unknown>;
  const vendor = fields["message"] ?? fields["error"];
  let message =
    typeof vendor === "string" ? vendor : `Request failed with HTTP ${status}`;
  if (status === 429 && retryAfter !== null) {
    message += ` (Retry-After: ${retryAfter})`;
  }
  throw new KinstaClientError(message, errorCode(status), status);
}

function errorCode(status: number): KinstaErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 429) return "RATE_LIMITED";
  return status < 500 ? "VALIDATION_ERROR" : "SERVER_ERROR";
}
