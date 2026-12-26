import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  ASYNC,
  bool,
  id,
  list,
  num,
  obj,
  siteId,
  str,
  text,
  userId,
  any,
} from "./schemas.js";

const companyUser = obj({
  id: str,
  email: str,
  full_name: str,
  image: str,
  type_2fa: str,
});
const capability = obj({
  id: str,
  type: str,
  role: str,
  company_id: str,
  site_id: str,
  id_company: str,
  id_site: str,
});

export const siteCapabilities = z
  .array(
    z.object({
      site_id: siteId,
      role: z.enum(["site-admin", "site-developer"]).describe("Site role."),
    })
  )
  .min(1)
  .describe("Sites and the role set on each of them.");

export const companyRole = z
  .enum(["company-admin", "company-developer", "company-billing"])
  .describe("Company role.");

const listFilters = (noun: string): Record<string, z.ZodType> => ({
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(`Number of ${noun} to skip (default 0).`),
  limit: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe(`Maximum number of ${noun} to return (default 30).`),
  search: text(`Search term to filter the ${noun} by.`).optional(),
  status: z
    .enum(["active", "inactive"])
    .optional()
    .describe(`Only ${noun} with this status.`),
  column: z
    .enum(["vulnerable", "updatesAvailable"])
    .optional()
    .describe(`Only vulnerable ${noun}, or ${noun} with updates available.`),
  order_by: z
    .object({
      field: z
        .enum(["name", "environments", "updates"])
        .describe("Field to sort by."),
      order: z.enum(["ascend", "descend"]).describe("Sort direction."),
    })
    .optional()
    .describe("Sort order."),
});

const companyItems = obj({
  total: num,
  last_updated_at: str,
  items: list(
    obj({
      name: str,
      title: str,
      latest_version: str,
      is_latest_version_vulnerable: bool,
      environment_count: num,
      update_count: num,
      environments: list(any),
    })
  ),
});

export const companyTools: ToolDef[] = [
  {
    name: "kinsta_company_users",
    title: "List Company Users",
    description:
      "List the company's users with their user IDs, two-factor type and company or site roles.",
    effect: "read",
    path: "/company/{company_id}/users",
    output: obj({
      company: obj({
        users: list(obj({ user: companyUser, capabilities: list(capability) })),
      }),
    }),
  },
  {
    name: "kinsta_company_users_get",
    title: "Get Company User",
    description: "Get one company user with their roles.",
    effect: "read",
    path: "/company/{company_id}/users/{id_user}",
    input: { id_user: userId },
    output: obj({
      company: obj({
        user_by_id: obj({
          user: companyUser,
          capabilities: list(capability),
        }),
      }),
    }),
  },
  {
    name: "kinsta_company_users_set-company-role",
    title: "Set Company Role",
    description: `Replace the company-level role of an existing user, which changes what they can access. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/company/{company_id}/users/company-capabilities",
    input: { user_id: userId, role: companyRole },
    output: accepted,
  },
  {
    name: "kinsta_company_users_set-site-roles",
    title: "Set Site Roles",
    description:
      "Set site roles for one or more existing users; each entry applies to every listed user. Asynchronous: poll the returned operation_id with kinsta_operations_status.",
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/company/{company_id}/users/site-capabilities",
    input: {
      user_ids: z
        .array(userId)
        .min(1)
        .describe("IDs of the company users to change."),
      site_capabilities: siteCapabilities,
    },
    output: accepted,
  },
  {
    name: "kinsta_company_regions",
    title: "List Available Regions",
    description:
      "List the data center regions where the company can create sites.",
    effect: "read",
    path: "/company/{company_id}/available-regions",
    output: obj({
      company: obj({
        available_regions: list(obj({ name: str, region: str })),
      }),
    }),
  },
  {
    name: "kinsta_company_api-keys",
    title: "List API Keys",
    description:
      "List the company's API keys with name, status and expiry. Key values are not returned.",
    effect: "read",
    path: "/company/{company_id}/api-keys",
    output: obj({
      api_keys: list(obj({ id: str, name: str, status: str, expires_at: str })),
    }),
  },
  {
    name: "kinsta_company_activity-logs",
    title: "List Activity Logs",
    description:
      "List actions performed in the company, who started them and their result. Paginate with limit and offset.",
    effect: "read",
    path: "/company/{company_id}/activity-logs",
    input: {
      limit: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Maximum number of entries (default 10)."),
      offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Number of entries to skip (default 0)."),
      category: z
        .enum([
          "siteActions",
          "kinstaDns",
          "migrations",
          "billing",
          "notifications",
          "userManagement",
          "personalSettings",
          "samlSso",
        ])
        .optional()
        .describe("Only entries of this category."),
      site_id: siteId.optional(),
      id_initiated_by: userId
        .optional()
        .describe("Only entries started by this user ID."),
      id_api_key: id(
        "Only entries started with this API key ID, from kinsta_company_api-keys."
      ).optional(),
      language: z
        .enum(["da", "de", "en", "es", "fr", "it", "ja", "nl", "pt", "sv"])
        .optional()
        .describe("Language of the descriptions (default en)."),
    },
    output: obj({
      company: obj({
        activity_logs: obj({
          total: num,
          items: list(
            obj({
              id: num,
              site_id: str,
              created_at: num,
              is_done: bool,
              has_failed: bool,
              has_warning: bool,
              type: str,
              public_error: str,
              ip_address: str,
              initiated_by: any,
              api_key_info: any,
              descriptions: list(str),
            })
          ),
        }),
      }),
    }),
  },
  {
    name: "kinsta_company_plugins",
    title: "List Company Plugins",
    description:
      "List WordPress plugins across all company sites, with versions, vulnerability flags and pending updates.",
    effect: "read",
    path: "/company/{company_id}/wp-plugins",
    getBody: true,
    input: listFilters("plugins"),
    output: obj({ company: obj({ plugins: companyItems }) }),
  },
  {
    name: "kinsta_company_themes",
    title: "List Company Themes",
    description:
      "List WordPress themes across all company sites, with versions, vulnerability flags and pending updates.",
    effect: "read",
    path: "/company/{company_id}/wp-themes",
    getBody: true,
    input: listFilters("themes"),
    output: obj({ company: obj({ themes: companyItems }) }),
  },
];
