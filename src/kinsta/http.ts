/**
 * Single HTTP exchange, without retries or error mapping.
 *
 * Kinsta documents the filters of four GET endpoints as a JSON request body.
 * fetch() refuses a GET with a body, so those go through node:http(s).
 * Neither path follows redirects, so credentials stay with the API host.
 */

import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

export interface HttpRequest {
  url: URL;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
  signal: AbortSignal;
}

export interface HttpResponse {
  status: number;
  retryAfter: string | null;
  text: string;
}

export async function exchange(options: HttpRequest): Promise<HttpResponse> {
  const { url, method, headers, body, signal } = options;
  if (method === "GET" && body !== undefined) {
    return getWithBody(url, headers, body, signal);
  }
  const response = await fetch(url, {
    method,
    headers,
    body: body ?? null,
    signal,
    redirect: "manual",
  });
  return {
    status: response.status,
    retryAfter: response.headers.get("retry-after"),
    text: await response.text(),
  };
}

function getWithBody(
  url: URL,
  headers: Record<string, string>,
  body: string,
  signal: AbortSignal
): Promise<HttpResponse> {
  const send = url.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = send(
      url,
      {
        method: "GET",
        headers: { ...headers, "Content-Length": Buffer.byteLength(body) },
        signal,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("error", reject);
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            retryAfter: res.headers["retry-after"] ?? null,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}
