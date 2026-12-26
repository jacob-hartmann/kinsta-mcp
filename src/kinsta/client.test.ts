import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startFakeKinsta, type FakeKinsta } from "../__fixtures__/harness.js";
import { loadKinstaConfig } from "./auth.js";
import { KinstaClient } from "./client.js";

let fake: FakeKinsta;
let waits: number[];
let client: KinstaClient;

beforeAll(async () => {
  fake = await startFakeKinsta();
});
afterAll(() => fake.close());
beforeEach(() => {
  fake.requests.length = 0;
  waits = [];
  client = new KinstaClient(loadKinstaConfig(), (ms) => {
    waits.push(ms);
    return Promise.resolve();
  });
});

/** Replies in order; the last one repeats. */
function replies(...list: ReturnType<FakeKinsta["reply"]>[]): void {
  fake.reply = () => list[fake.requests.length - 1] ?? list.at(-1) ?? {};
}

describe("retries", () => {
  it("waits for Retry-After on 429, also for a POST", async () => {
    replies(
      { status: 429, headers: { "retry-after": "2" } },
      { body: { ok: true } }
    );
    await expect(
      client.request({ path: "/x", method: "POST", body: { a: 1 } })
    ).resolves.toEqual({ ok: true });
    expect(waits).toEqual([2000]);
    expect(fake.requests).toHaveLength(2);
  });

  it("accepts an HTTP date in Retry-After", async () => {
    replies(
      { status: 503, headers: { "retry-after": new Date(0).toUTCString() } },
      {}
    );
    await client.request({ path: "/x" });
    expect(waits).toEqual([0]);
  });

  it("returns a long Retry-After to the caller", async () => {
    replies({ status: 429, headers: { "retry-after": "600" } });
    await expect(client.request({ path: "/x" })).rejects.toMatchObject({
      code: "RATE_LIMITED",
      message: expect.stringContaining("Retry-After: 600") as unknown,
    });
    expect(waits).toEqual([]);
  });

  it("backs off on gateway errors and gives up", async () => {
    replies({ status: 502 });
    await expect(client.request({ path: "/x" })).rejects.toMatchObject({
      code: "SERVER_ERROR",
      statusCode: 502,
    });
    expect(waits).toEqual([1000, 2000]);
  });

  it("does not repeat a non-idempotent POST", async () => {
    replies({ status: 503 });
    await expect(
      client.request({ path: "/x", method: "POST" })
    ).rejects.toMatchObject({ code: "SERVER_ERROR" });
    expect(fake.requests).toHaveLength(1);
  });

  it("retries network errors only when idempotent", async () => {
    const offline = new KinstaClient(
      { ...loadKinstaConfig(), baseUrl: "http://127.0.0.1:1" },
      (ms) => {
        waits.push(ms);
        return Promise.resolve();
      }
    );
    await expect(offline.request({ path: "/x" })).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    expect(waits).toHaveLength(2);
    await expect(
      offline.request({ path: "/x", method: "DELETE" })
    ).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(waits).toHaveLength(2);
  });
});

describe("responses", () => {
  it.each([
    ["204", { status: 204, raw: "" }],
    ["empty 200", { raw: "" }],
  ])("treats %s as success", async (_label, reply) => {
    replies(reply);
    await expect(client.request({ path: "/x" })).resolves.toEqual({});
  });

  it.each([
    [400, "VALIDATION_ERROR"],
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [500, "SERVER_ERROR"],
  ])("maps %i to %s with the vendor message", async (status, code) => {
    replies({ status, body: { message: "vendor says no" } });
    await expect(client.request({ path: "/x" })).rejects.toMatchObject({
      code,
      message: "vendor says no",
    });
  });

  it("reads the error field and falls back to the status", async () => {
    replies({ status: 400, body: { error: "bad" } });
    await expect(client.request({ path: "/x" })).rejects.toThrow("bad");
    replies({ status: 418, raw: "<html>" });
    await expect(client.request({ path: "/x" })).rejects.toThrow("HTTP 418");
  });

  it("rejects a non-JSON success", async () => {
    replies({ raw: "<html>" });
    await expect(client.request({ path: "/x" })).rejects.toThrow("non-JSON");
  });

  it.each(["GET", "POST"] as const)(
    "does not follow a redirect (%s)",
    async (method) => {
      replies({ status: 302, headers: { location: `${fake.url}/elsewhere` } });
      await expect(client.request({ path: "/x", method })).rejects.toThrow(
        "redirect"
      );
      expect(fake.requests).toHaveLength(1);
    }
  );

  it("does not follow a redirect of a GET with a body", async () => {
    replies({ status: 302, headers: { location: `${fake.url}/elsewhere` } });
    await expect(
      client.request({ path: "/x", body: { a: 1 } })
    ).rejects.toThrow("redirect");
    expect(fake.requests).toHaveLength(1);
  });

  it("reports cancellation", async () => {
    await expect(
      client.request({ path: "/x", signal: AbortSignal.abort() })
    ).rejects.toMatchObject({ code: "CANCELLED" });
  });
});

describe("configuration", () => {
  it.each(["KINSTA_API_KEY", "KINSTA_COMPANY_ID"])("requires %s", (name) => {
    const saved = process.env[name];
    Reflect.deleteProperty(process.env, name);
    expect(() => loadKinstaConfig()).toThrow(name);
    process.env[name] = saved;
  });
});
