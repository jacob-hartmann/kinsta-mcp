/**
 * Declares a tool as data and registers it: one tool is one API operation.
 */
import type {
  CallToolResult,
  McpServer,
  ServerContext,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { KinstaAuthError, loadKinstaConfig } from "../kinsta/auth.js";
import { KinstaClient, type HttpMethod } from "../kinsta/client.js";
import { KinstaClientError, type KinstaErrorCode } from "../kinsta/types.js";

/** read: changes nothing. destructive: deletes, overwrites, rotates or purges. */
export type Effect = "read" | "write" | "destructive";

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  effect: Effect;
  /** Repeating the call has no extra effect. Reads always are. */
  idempotent?: boolean;
  method?: HttpMethod;
  /** `{name}` is filled from the input; `{company_id}` from the configuration. */
  path?: string;
  /** Input properties, named as the vendor names them. */
  input?: Record<string, z.ZodType>;
  output: z.ZodType;
  /** Send the company ID under this name, in the query (GET) or body. */
  company?: "company" | "company_id";
  /** This GET takes its inputs as a JSON request body. */
  getBody?: boolean;
  /** Replaces the API request for tools that make none. */
  run?: () => CallToolResult;
}

const HINTS: Record<KinstaErrorCode, string> = {
  UNAUTHORIZED:
    "Generate a new API key in MyKinsta > Company settings > API Keys.",
  FORBIDDEN: "Check that the API key's role covers this company and resource.",
  NOT_FOUND: "Check the ID with the matching list tool.",
  RATE_LIMITED: "Wait before calling again.",
  VALIDATION_ERROR: "Correct the inputs and try again.",
  SERVER_ERROR:
    "Try again later. After a write, check the current state before repeating it.",
  NETWORK_ERROR:
    "Check the connection. After a write, check the current state before repeating it.",
  TIMEOUT: "After a write, check the current state before repeating it.",
  CANCELLED: "After a write, check the current state before repeating it.",
  UNKNOWN:
    "Check the configuration. After a write, check the current state before repeating it.",
};

export function errorText(error: unknown): string {
  if (error instanceof KinstaClientError) {
    const status = error.statusCode ? `, HTTP ${error.statusCode}` : "";
    return `Kinsta API Error (${error.code}${status}): ${error.message}\n${HINTS[error.code]}`;
  }
  if (error instanceof KinstaAuthError) {
    return `Authentication Error: ${error.message}`;
  }
  return `Error: ${error instanceof Error ? error.message : String(error)}`;
}

/** Wraps arrays and scalars so every result is an object. */
function toObject(data: unknown): Record<string, unknown> {
  if (Array.isArray(data)) return { items: data };
  if (data !== null && typeof data === "object") {
    return data as Record<string, unknown>;
  }
  return { result: data };
}

/**
 * The API call has already succeeded here, so a response that does not match
 * the output schema must not look like a failure: the SDK would reject it and
 * a write could be repeated. Mismatching values become null in the structured
 * content; the text always holds the response as received.
 */
export function toResult(
  schema: z.ZodType,
  data: Record<string, unknown>
): CallToolResult {
  const raw = JSON.stringify(data, null, 2);
  const content = [{ type: "text" as const, text: raw }];
  const parsed = schema.safeParse(data);
  if (parsed.success) return { content, structuredContent: data };

  const fitted = structuredClone(data);
  for (const { path } of parsed.error.issues) {
    let target: unknown = fitted;
    for (const key of path.slice(0, -1)) {
      target = (target as Record<PropertyKey, unknown> | null)?.[key];
    }
    const last = path.at(-1);
    if (last !== undefined && target !== null) {
      (target as Record<PropertyKey, unknown>)[last] = null;
    }
  }
  if (schema.safeParse(fitted).success) {
    return { content, structuredContent: fitted };
  }
  return {
    isError: true,
    content: [
      {
        type: "text",
        text: `The request succeeded. Do not repeat it. The response has an unexpected shape:\n${raw}`,
      },
    ],
  };
}

export async function callApi(
  def: ToolDef,
  args: Record<string, unknown>,
  signal?: AbortSignal
): Promise<unknown> {
  const client = new KinstaClient(loadKinstaConfig());
  const rest: Record<string, unknown> = { ...args };
  const path = (def.path ?? "").replace(
    /\{(\w+)\}/g,
    (_match, name: string) => {
      const value = rest[name] ?? client.companyId;
      Reflect.deleteProperty(rest, name);
      // Operation IDs look like `sites:add-<uuid>`; keep the colon readable.
      return encodeURIComponent(value as string | number).replaceAll(
        "%3A",
        ":"
      );
    }
  );
  if (def.company) rest[def.company] = client.companyId;

  const method = def.method ?? "GET";
  const entries = Object.entries(rest).filter(([, v]) => v !== undefined);
  const asQuery = method === "GET" && !def.getBody;
  return client.request({
    path,
    method,
    ...(asQuery
      ? {
          query: Object.fromEntries(entries.map(([k, v]) => [k, String(v)])),
        }
      : entries.length > 0 && { body: Object.fromEntries(entries) }),
    idempotent: def.effect === "read" || def.idempotent === true,
    signal,
  });
}

export function registerTool(server: McpServer, def: ToolDef): void {
  server.registerTool(
    def.name,
    {
      title: def.title,
      description: def.description,
      inputSchema: z.object(def.input ?? {}),
      outputSchema: def.output,
      annotations: {
        readOnlyHint: def.effect === "read",
        destructiveHint: def.effect === "destructive",
        idempotentHint: def.effect === "read" || def.idempotent === true,
        openWorldHint: true,
      },
    },
    async (args: unknown, ctx: ServerContext): Promise<CallToolResult> => {
      if (def.run) return def.run();
      try {
        const data = toObject(
          await callApi(def, args as Record<string, unknown>, ctx.mcpReq.signal)
        );
        return toResult(def.output, data);
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: errorText(error) }],
        };
      }
    }
  );
}
