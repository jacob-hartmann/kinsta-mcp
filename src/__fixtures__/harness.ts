/**
 * A fake Kinsta API on localhost and an in-process MCP client.
 */
import { createServer as createHttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer } from "../server.js";

export const COMPANY_ID = "company-1";

export interface Seen {
  method: string;
  path: string;
  query: Record<string, string>;
  authorization: string | undefined;
  body: unknown;
}

export interface Reply {
  status?: number;
  body?: unknown;
  /** Sent as is instead of body. */
  raw?: string;
  headers?: Record<string, string>;
}

export interface FakeKinsta {
  url: string;
  requests: Seen[];
  reply: (request: Seen) => Reply;
  close: () => Promise<void>;
}

/** Starts the fake and points the configuration variables at it. */
export async function startFakeKinsta(): Promise<FakeKinsta> {
  const http = createHttpServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const url = new URL(req.url ?? "/", "http://localhost");
      const text = Buffer.concat(chunks).toString("utf8");
      const seen: Seen = {
        method: req.method ?? "",
        path: url.pathname.replace(/^\/v2/, ""),
        query: Object.fromEntries(url.searchParams),
        authorization: req.headers.authorization,
        body: text === "" ? undefined : (JSON.parse(text) as unknown),
      };
      fake.requests.push(seen);
      const { status = 200, body = {}, raw, headers } = fake.reply(seen);
      res.writeHead(status, {
        "content-type": "application/json",
        ...headers,
      });
      res.end(raw ?? JSON.stringify(body));
    });
  });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const { port } = http.address() as AddressInfo;

  const fake: FakeKinsta = {
    url: `http://127.0.0.1:${port}/v2`,
    requests: [],
    reply: () => ({}),
    close: () =>
      new Promise((resolve) => {
        http.closeAllConnections();
        http.close(() => {
          resolve();
        });
      }),
  };
  process.env["KINSTA_API_KEY"] = "test-key";
  process.env["KINSTA_COMPANY_ID"] = COMPANY_ID;
  process.env["KINSTA_API_BASE_URL"] = fake.url;
  return fake;
}

/** A client of a fresh server, over a stdio-like in-process transport. */
export async function connect(
  mode: "auto" | "legacy" = "auto"
): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  serveStdio(createServer, { transport: serverSide });
  const client = new Client(
    { name: "test", version: "1.0.0" },
    mode === "auto" ? { versionNegotiation: { mode } } : {}
  );
  await client.connect(clientSide);
  return client;
}
