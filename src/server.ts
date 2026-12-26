/**
 * Builds the MCP server. One instance is created per connection.
 */
import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/server";
import { registerPrompts } from "./prompts/index.js";
import { registerResources } from "./resources/index.js";
import { registerTools } from "./tools/toolsets.js";

export const SERVER_NAME = "kinsta-mcp";

// Read the version from package.json to keep it in sync
const require = createRequire(import.meta.url);
export const { version: SERVER_VERSION } = require("../package.json") as {
  version: string;
};

/** Lists that hold no account data and only change with the server version. */
const STATIC = { ttlMs: 3_600_000, cacheScope: "public" } as const;

export function createServer(): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      instructions:
        "Manage WordPress sites on Kinsta. Find sites with kinsta_sites_list, then environment IDs with kinsta_environments_list. " +
        "Changes usually return an operation_id: poll kinsta_operations_status until it finishes. " +
        "Ask the user before deleting, restoring, pushing, resetting or changing DNS, because these affect live websites.",
      cacheHints: {
        "server/discover": STATIC,
        "tools/list": STATIC,
        "prompts/list": STATIC,
        "resources/templates/list": STATIC,
        "resources/list": { ttlMs: 60_000, cacheScope: "private" },
      },
    }
  );

  registerTools(server);
  registerResources(server);
  registerPrompts(server);

  return server;
}
