/**
 * Kinsta client types.
 */

export type KinstaErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "VALIDATION_ERROR"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "CANCELLED"
  | "UNKNOWN";

export class KinstaClientError extends Error {
  constructor(
    message: string,
    public readonly code: KinstaErrorCode,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = "KinstaClientError";
  }
}

export interface KinstaConfig {
  apiKey: string;
  companyId: string;
  baseUrl: string;
}
