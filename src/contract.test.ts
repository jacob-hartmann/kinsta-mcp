/**
 * Calls every tool through an MCP client against a fake Kinsta API and checks
 * the request against the coverage manifest. Responses are samples taken from
 * the vendor's OpenAPI examples and schemas.
 */
import type { Client } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import responses from "./__fixtures__/responses.json" with { type: "json" };
import {
  COMPANY_ID,
  connect,
  startFakeKinsta,
  type FakeKinsta,
} from "./__fixtures__/harness.js";
import { API_OPERATIONS } from "./api-coverage.js";

/** Kinsta documents the filters of these as a GET request body. */
const GET_WITH_BODY = /\/wp-(plugins|themes)$/;

const OVERRIDES: Record<string, unknown> = {
  wp_command: "wp core version",
  web_root_subfolder: "/public",
  time_zone: "02:00",
  password: "a-long-test-password",
};

interface JsonSchema {
  type?: string;
  format?: string;
  enum?: unknown[];
  const?: unknown;
  minimum?: number;
  maxLength?: number;
  anyOf?: JsonSchema[];
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  description?: string;
  default?: unknown;
}

function sample(name: string, schema: JsonSchema): unknown {
  if (name in OVERRIDES) return OVERRIDES[name];
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  if (schema.anyOf) return sample(name, schema.anyOf[0] ?? {});
  if (schema.type === "boolean") return true;
  if (schema.type === "integer" || schema.type === "number") {
    return Math.max(schema.minimum ?? 7, 1);
  }
  if (schema.type === "array") return [sample(name, schema.items ?? {})];
  if (schema.type === "object") {
    return Object.fromEntries(
      Object.entries(schema.properties ?? {}).map(([key, value]) => [
        key,
        sample(key, value),
      ])
    );
  }
  if (schema.format === "email") return "person@example.com";
  return `${name}-1`.slice(0, schema.maxLength);
}

let fake: FakeKinsta;
let client: Client;
let tools: Awaited<ReturnType<Client["listTools"]>>["tools"];

beforeAll(async () => {
  fake = await startFakeKinsta();
  client = await connect();
  ({ tools } = await client.listTools());
});

afterAll(async () => {
  await client.close();
  await fake.close();
});

describe("coverage manifest", () => {
  it("has exactly one tool per operation, plus ping", () => {
    const covered = API_OPERATIONS.map(([, , tool]) => tool);
    expect(new Set(covered).size).toBe(covered.length);
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      [...covered, "kinsta_ping"].sort()
    );
  });

  it("describes and annotates every tool", () => {
    for (const tool of tools) {
      expect(tool.name).toMatch(/^[a-zA-Z0-9_.-]{1,64}$/);
      expect(tool.title, tool.name).toBeTruthy();
      expect(tool.description, tool.name).toBeTruthy();
      expect(tool.outputSchema, tool.name).toBeDefined();
      expect(Object.keys(tool.annotations ?? {}).sort()).toEqual([
        "destructiveHint",
        "idempotentHint",
        "openWorldHint",
        "readOnlyHint",
      ]);
      const input = tool.inputSchema as JsonSchema;
      for (const [name, property] of Object.entries(input.properties ?? {})) {
        expect(property.description, `${tool.name}.${name}`).toBeTruthy();
      }
    }
  });
});

describe.each(API_OPERATIONS)("%s %s", (method, path, name, required) => {
  it(`is sent by ${name}`, async () => {
    const tool = tools.find((candidate) => candidate.name === name);
    const input = (tool?.inputSchema ?? {}) as JsonSchema;
    const properties = input.properties ?? {};
    for (const key of required) {
      const property = properties[key];
      if (property && property.default === undefined) {
        expect(input.required).toContain(key);
      }
    }
    const args = sample("args", {
      type: "object",
      properties,
    }) as Record<string, unknown>;
    const response = (
      responses as Record<string, { status: number; body: unknown }>
    )[name] ?? { status: 200, body: {} };
    fake.reply = () => response;
    fake.requests.length = 0;

    const result = await client.callTool({ name, arguments: args });

    expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
    expect(fake.requests).toHaveLength(1);
    const [seen] = fake.requests;
    expect(seen?.method).toBe(method);
    expect(seen?.authorization).toBe("Bearer test-key");

    const pattern = new RegExp(`^${path.replace(/\{\w+\}/g, "([^/]+)")}$`);
    const segments = pattern.exec(seen?.path ?? "")?.slice(1);
    expect(segments, seen?.path).toBeDefined();
    const rest = { ...args };
    for (const segment of segments ?? []) {
      if (segment === COMPANY_ID) continue;
      const key = Object.keys(rest).find((k) => String(rest[k]) === segment);
      expect(key, `path segment ${segment}`).toBeDefined();
      Reflect.deleteProperty(rest, key ?? "");
    }
    for (const key of ["company", "company_id"]) {
      if (required.includes(key)) rest[key] = COMPANY_ID;
    }

    if (method === "GET" && !GET_WITH_BODY.test(path)) {
      expect(seen?.query).toEqual(
        Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, String(v)]))
      );
      expect(seen?.body).toBeUndefined();
    } else {
      expect(seen?.query).toEqual({});
      expect(seen?.body).toEqual(
        Object.keys(rest).length > 0 ? rest : undefined
      );
    }
    const data = Array.isArray(response.body)
      ? { items: response.body }
      : (response.body ?? {});
    expect(result.structuredContent).toEqual(data);
  });
});
