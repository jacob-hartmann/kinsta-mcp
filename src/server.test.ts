/**
 * Protocol behaviour, toolset filtering, errors, resources and prompts.
 */
import type { Client } from "@modelcontextprotocol/client";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  connect,
  startFakeKinsta,
  type FakeKinsta,
} from "./__fixtures__/harness.js";
import { z } from "zod";
import { toResult } from "./tools/define.js";
import { selectTools, TOOLSETS } from "./tools/toolsets.js";

let fake: FakeKinsta;
let client: Client;

beforeAll(async () => {
  fake = await startFakeKinsta();
  client = await connect();
});
afterAll(async () => {
  await client.close();
  await fake.close();
});
afterEach(() => {
  fake.reply = () => ({});
  fake.requests.length = 0;
});

describe("protocol", () => {
  it("serves 2026-07-28 clients, with cache hints", async () => {
    expect(client.getProtocolEra()).toBe("modern");
    expect(client.getInstructions()).toContain("kinsta_operations_status");
    const first = await client.listTools();
    expect(first).toMatchObject({ ttlMs: 3_600_000, cacheScope: "public" });
    const second = await client.listTools();
    expect(second.tools.map((t) => t.name)).toEqual(
      first.tools.map((t) => t.name)
    );
  });

  it("serves 2025 clients", async () => {
    const legacy = await connect("legacy");
    expect(legacy.getProtocolEra()).toBe("legacy");
    const { tools } = await legacy.listTools();
    expect(tools.length).toBe(selectTools({}).length);
    await legacy.close();
  });
});

describe("toolsets", () => {
  it("selects the named groups", () => {
    const names = selectTools({ KINSTA_TOOLSETS: "logs, dns" }).map(
      (tool) => tool.name
    );
    expect(names).toEqual(
      [...(TOOLSETS["dns"] ?? []), ...(TOOLSETS["logs"] ?? [])].map(
        (tool) => tool.name
      )
    );
  });

  it("keeps only read-only tools in read-only mode", () => {
    const tools = selectTools({ KINSTA_READ_ONLY: "true" });
    expect(tools.every((tool) => tool.effect === "read")).toBe(true);
    expect(tools.map((t) => t.name)).not.toContain("kinsta_sites_delete");
  });

  it("rejects unknown groups and lists the valid ones", () => {
    expect(() => selectTools({ KINSTA_TOOLSETS: "nope" })).toThrow(
      /nope.*general, company/
    );
  });
});

describe("tool errors", () => {
  it("returns the vendor message and what to do", async () => {
    fake.reply = () => ({ status: 404, body: { message: "no such site" } });
    const result = await client.callTool({
      name: "kinsta_sites_get",
      arguments: { site_id: "abc" },
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toMatch(
      /NOT_FOUND, HTTP 404.*no such site.*list tool/
    );
  });

  it("rejects an ID that would change the path", async () => {
    const result = await client.callTool({
      name: "kinsta_sites_get",
      arguments: { site_id: "../company" },
    });
    expect(result.isError).toBe(true);
    expect(fake.requests).toHaveLength(0);
  });

  it("keeps the colon of an operation ID", async () => {
    await client.callTool({
      name: "kinsta_operations_status",
      arguments: { operation_id: "sites:add-1234" },
    });
    expect(fake.requests[0]?.path).toBe("/operations/sites:add-1234");
  });

  it("sends no body when a GET has no filters", async () => {
    await client.callTool({ name: "kinsta_company_plugins", arguments: {} });
    expect(fake.requests[0]?.body).toBeUndefined();
  });

  it("accepts null fields and wraps arrays", async () => {
    fake.reply = () => ({ body: [1] });
    const list = await client.callTool({
      name: "kinsta_labels_list",
      arguments: {},
    });
    expect(list.structuredContent).toEqual({ items: [1] });
    fake.reply = () => ({ body: { site: null } });
    const site = await client.callTool({
      name: "kinsta_sites_get",
      arguments: { site_id: "a" },
    });
    expect(site.isError).toBeFalsy();
    fake.reply = () => ({ body: "done" });
    const scalar = await client.callTool({
      name: "kinsta_labels_list",
      arguments: {},
    });
    expect(scalar.structuredContent).toEqual({ result: "done" });
  });

  it("never reports a successful call as failed", async () => {
    const body = { operation_id: 5, message: "started", status: "202" };
    fake.reply = () => ({ status: 202, body });
    const fitted = await client.callTool({
      name: "kinsta_sites_delete",
      arguments: { site_id: "a" },
    });
    expect(fitted.isError).toBeFalsy();
    expect(fitted.structuredContent).toEqual({
      operation_id: null,
      message: "started",
      status: null,
    });
    expect(fitted.content).toEqual([
      { type: "text", text: JSON.stringify(body, null, 2) },
    ]);

    fake.reply = () => ({ body: { labels: ["odd"] } });
    const item = await client.callTool({
      name: "kinsta_labels_list",
      arguments: {},
    });
    expect(item.structuredContent).toEqual({ labels: [null] });

    // Nothing can be blanked here, because the schema does not allow null.
    const unfit = toResult(z.object({ id: z.string() }), { id: 7 });
    expect(unfit.isError).toBe(true);
    expect(JSON.stringify(unfit.content)).toContain("Do not repeat it");
  });

  it("reports missing credentials", async () => {
    const key = process.env["KINSTA_API_KEY"];
    delete process.env["KINSTA_API_KEY"];
    const result = await client.callTool({
      name: "kinsta_sites_list",
      arguments: {},
    });
    expect(JSON.stringify(result.content)).toContain("Authentication Error");
    const ping = await client.callTool({ name: "kinsta_ping", arguments: {} });
    expect(ping.isError).toBe(true);
    process.env["KINSTA_API_KEY"] = key;
    const ok = await client.callTool({ name: "kinsta_ping", arguments: {} });
    expect(ok.structuredContent).toEqual({ configured: true });
  });
});

const SITES = { company: { sites: [{ id: "s1", name: "My Site" }] } };
const DOMAINS = { company: { domains: [{ id: "d1", name: "example.com" }] } };
function account(): void {
  fake.reply = ({ path }) => ({
    body: path === "/sites" ? SITES : path === "/domains" ? DOMAINS : {},
  });
}

describe("resources", () => {
  it("lists fixed and per-object resources", async () => {
    account();
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toEqual(
      expect.arrayContaining([
        "kinsta://sites",
        "kinsta://regions",
        "kinsta://domains",
        "kinsta://sites/s1",
        "kinsta://sites/s1/environments",
        "kinsta://domains/d1/dns-records",
      ])
    );
    for (const { name } of resources) {
      expect(name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
    }
  });

  it.each([
    ["kinsta://sites", "/sites"],
    ["kinsta://regions", "/company/company-1/available-regions"],
    ["kinsta://domains", "/domains"],
    ["kinsta://sites/s1", "/sites/s1"],
    ["kinsta://sites/s1/environments", "/sites/s1/environments"],
    ["kinsta://domains/d1/dns-records", "/domains/d1/dns-records"],
  ])("reads %s", async (uri, path) => {
    const { contents } = await client.readResource({ uri });
    expect(contents[0]).toMatchObject({ uri, mimeType: "application/json" });
    expect(fake.requests[0]?.path).toBe(path);
  });

  it("completes IDs, and returns nothing when the list fails", async () => {
    account();
    const ref = {
      type: "ref/resource" as const,
      uri: "kinsta://domains/{domain_id}/dns-records",
    };
    const argument = { name: "domain_id", value: "d" };
    const ok = await client.complete({ ref, argument });
    expect(ok.completion.values).toEqual(["d1"]);
    fake.reply = () => ({ status: 401 });
    const failed = await client.complete({ ref, argument });
    expect(failed.completion.values).toEqual([]);
    const { resources } = await client.listResources(undefined, {
      cacheMode: "refresh",
    });
    expect(resources).toHaveLength(3);
  });

  it("answers -32602 for a missing object or a bad ID", async () => {
    fake.reply = () => ({ status: 404 });
    for (const uri of ["kinsta://sites/gone", "kinsta://sites/a%2Fb"]) {
      await expect(client.readResource({ uri })).rejects.toMatchObject({
        code: -32602,
      });
    }
  });

  it("surfaces other API errors", async () => {
    fake.reply = () => ({ status: 401, body: { message: "bad key" } });
    await expect(
      client.readResource({ uri: "kinsta://sites" }, { cacheMode: "refresh" })
    ).rejects.toThrow("bad key");
  });
});

describe("prompts", () => {
  it("offers prompts that name existing tools", async () => {
    const { prompts } = await client.listPrompts();
    expect(prompts.length).toBeGreaterThanOrEqual(3);
    expect(prompts.length).toBeLessThanOrEqual(6);
    const tools = new Set(selectTools({}).map((tool) => tool.name));
    for (const prompt of prompts) {
      const { messages } = await client.getPrompt({
        name: prompt.name,
        arguments: Object.fromEntries(
          (prompt.arguments ?? []).map((a) => [a.name, "x"])
        ),
      });
      const text = JSON.stringify(messages);
      const named = text.match(/kinsta_[a-zA-Z0-9_-]+/g) ?? [];
      expect(named.length).toBeGreaterThan(0);
      for (const name of named) expect(tools, prompt.name).toContain(name);
    }
  });
});
