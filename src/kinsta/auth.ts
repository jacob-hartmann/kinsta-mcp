/**
 * Kinsta authentication from environment variables.
 *
 *   - KINSTA_API_KEY (required), sent as a bearer token
 *   - KINSTA_COMPANY_ID (required)
 *   - KINSTA_API_BASE_URL (optional)
 */

import { KINSTA_API_BASE_URL } from "../constants.js";
import type { KinstaConfig } from "./types.js";

export class KinstaAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KinstaAuthError";
  }
}

/** @throws {KinstaAuthError} if required credentials are missing. */
export function loadKinstaConfig(): KinstaConfig {
  const apiKey = process.env["KINSTA_API_KEY"];
  if (!apiKey) {
    throw new KinstaAuthError(
      "KINSTA_API_KEY environment variable is required. " +
        "Generate one in MyKinsta > Company settings > API Keys."
    );
  }

  const companyId = process.env["KINSTA_COMPANY_ID"];
  if (!companyId) {
    throw new KinstaAuthError(
      "KINSTA_COMPANY_ID environment variable is required. " +
        "Find it in MyKinsta under Company settings."
    );
  }

  const baseUrl = process.env["KINSTA_API_BASE_URL"] ?? KINSTA_API_BASE_URL;

  return { apiKey, companyId, baseUrl };
}
