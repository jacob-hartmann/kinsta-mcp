import { z } from "zod";
import type { ToolDef } from "./define.js";
import { envId, obj, str, text } from "./schemas.js";

export const logTools: ToolDef[] = [
  {
    name: "kinsta_logs_get",
    title: "Get Logs",
    description:
      "Get the latest lines of an environment's error, access or cache performance log. Filters apply only to the lines read.",
    effect: "read",
    path: "/sites/environments/{env_id}/logs",
    input: {
      env_id: envId,
      file_name: z
        .enum(["error", "access", "kinsta-cache-perf"])
        .default("error")
        .describe("Log file."),
      lines: z
        .number()
        .int()
        .min(1)
        .max(20000)
        .default(1000)
        .describe("Number of most recent lines to read."),
      from: text("Only entries at or after this ISO 8601 time.").optional(),
      to: text("Only entries at or before this ISO 8601 time.").optional(),
      search: text("Only entries containing this text.").optional(),
    },
    output: obj({
      environment: obj({ container_info: obj({ logs: str }) }),
    }),
  },
];
