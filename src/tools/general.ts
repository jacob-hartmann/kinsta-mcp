import { z } from "zod";
import type { ToolDef } from "./define.js";
import { any, bool, num, obj, str } from "./schemas.js";

export const generalTools: ToolDef[] = [
  {
    name: "kinsta_ping",
    title: "Ping",
    description:
      "Check that this server is running and that API credentials are configured. Makes no API call.",
    effect: "read",
    output: obj({ configured: bool }),
    run: () => {
      const configured = Boolean(
        process.env["KINSTA_API_KEY"] && process.env["KINSTA_COMPANY_ID"]
      );
      return {
        ...(!configured && { isError: true }),
        content: [
          {
            type: "text",
            text: configured
              ? "Kinsta MCP server is running and API credentials are configured."
              : "Kinsta MCP server is running, but API credentials are not configured. Set KINSTA_API_KEY and KINSTA_COMPANY_ID.",
          },
        ],
        structuredContent: { configured },
      };
    },
  },
  {
    name: "kinsta_auth_validate",
    title: "Validate API Key",
    description:
      "Check the configured API key and return its name, expiry and company ID.",
    effect: "read",
    path: "/validate",
    output: obj({ name: str, expires_at: str, company: str, status: str }),
  },
  {
    name: "kinsta_operations_status",
    title: "Check Operation Status",
    description:
      "Get the state of an asynchronous operation. The returned status is 202 while running, 200 on success, or the failure code with details in data. IDs expire after one hour, and a new site creation can report not found for a few seconds.",
    effect: "read",
    path: "/operations/{operation_id}",
    input: {
      operation_id: z
        .string()
        .regex(/^[A-Za-z0-9_:-]+$/, "Contains characters that are not allowed")
        .describe(
          "The operation_id returned by the call that started the operation."
        ),
    },
    output: obj({
      status: num,
      message: str,
      operation_id: str,
      support_reference_id: num,
      data: any,
    }),
  },
];
