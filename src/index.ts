#!/usr/bin/env node
/**
 * Kinsta MCP Server
 *
 * Model Context Protocol server for Kinsta WordPress hosting, over stdio.
 * All logging goes to stderr to avoid corrupting JSON-RPC over stdout.
 *
 * @see https://modelcontextprotocol.io/
 * @see https://kinsta.com/docs/kinsta-api/
 */

import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer, SERVER_NAME, SERVER_VERSION } from "./server.js";
import { selectTools } from "./tools/toolsets.js";

function main(): void {
  // Fail at startup, not on the first request, if KINSTA_TOOLSETS is wrong.
  selectTools();
  console.error(
    `[${SERVER_NAME}] Starting server v${SERVER_VERSION} (stdio transport)...`
  );
  const handle = serveStdio(createServer);

  process.on("SIGTERM", () => {
    void handle.close();
  });
  process.on("SIGINT", () => {
    void handle.close();
  });

  console.error(`[${SERVER_NAME}] Server running on stdio transport`);
}

try {
  main();
} catch (error: unknown) {
  console.error(`[${SERVER_NAME}] Fatal error:`, error);
  process.exit(1);
}
