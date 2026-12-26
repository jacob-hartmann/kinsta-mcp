/**
 * MCP resources: the lists and single objects worth attaching as context.
 */
import {
  ResourceNotFoundError,
  ResourceTemplate,
  type McpServer,
  type ReadResourceResult,
} from "@modelcontextprotocol/server";
import { loadKinstaConfig } from "../kinsta/auth.js";
import { KinstaClient } from "../kinsta/client.js";
import { KinstaClientError } from "../kinsta/types.js";
import { errorText } from "../tools/define.js";
import { mcpSafeName } from "../utils/slug.js";

interface Named {
  id: string;
  name: string;
}

const SAFE_ID = /^[A-Za-z0-9_-]+$/;

function client(): KinstaClient {
  return new KinstaClient(loadKinstaConfig());
}

async function fetchSites(): Promise<Named[]> {
  const api = client();
  const data = (await api.request({
    path: "/sites",
    query: { company: api.companyId },
  })) as { company?: { sites?: (Named & { display_name?: string })[] } };
  return data.company?.sites ?? [];
}

async function fetchDomains(): Promise<Named[]> {
  const api = client();
  const data = (await api.request({
    path: "/domains",
    query: { company: api.companyId },
  })) as { company?: { domains?: Named[] } };
  return data.company?.domains ?? [];
}

/** An API read as resource contents. `{company}` is the configured company. */
async function read(
  uri: URL,
  path: (companyId: string) => string,
  query?: (companyId: string) => Record<string, string>
): Promise<ReadResourceResult> {
  try {
    const api = client();
    const data = await api.request({
      path: path(api.companyId),
      ...(query && { query: query(api.companyId) }),
    });
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(data, null, 2),
        },
      ],
    };
  } catch (error) {
    if (error instanceof KinstaClientError && error.code === "NOT_FOUND") {
      throw new ResourceNotFoundError(uri.href);
    }
    throw new Error(errorText(error), { cause: error });
  }
}

/** One template per object type, listed and completed from a cheap list call. */
function template(
  pattern: string,
  variable: string,
  items: () => Promise<Named[]>,
  suffix: string
): ResourceTemplate {
  return new ResourceTemplate(pattern, {
    list: async () => {
      try {
        return {
          resources: (await items()).map((item) => ({
            uri: pattern.replace(`{${variable}}`, item.id),
            name: mcpSafeName(`${item.name}${suffix}`),
            title: `${item.name}${suffix.replace("_", " ")}`,
            mimeType: "application/json",
          })),
        };
      } catch {
        return { resources: [] };
      }
    },
    complete: {
      [variable]: async (value: string) => {
        try {
          return (await items())
            .map((item) => item.id)
            .filter((id) => id.startsWith(value))
            .slice(0, 100);
        } catch {
          return [];
        }
      },
    },
  });
}

function checkedId(uri: URL, value: unknown): string {
  const id = String(value);
  if (!SAFE_ID.test(id)) throw new ResourceNotFoundError(uri.href);
  return id;
}

const ACCOUNT = { ttlMs: 30_000, cacheScope: "private" } as const;
const json = "application/json";

export function registerResources(server: McpServer): void {
  server.registerResource(
    "sites",
    "kinsta://sites",
    {
      title: "Kinsta Sites",
      description: "All WordPress sites in your Kinsta company",
      mimeType: json,
      cacheHint: ACCOUNT,
    },
    (uri) =>
      read(
        uri,
        () => "/sites",
        (company) => ({ company })
      )
  );

  server.registerResource(
    "regions",
    "kinsta://regions",
    {
      title: "Available Regions",
      description: "Regions where the company can create sites",
      mimeType: json,
      cacheHint: { ttlMs: 3_600_000, cacheScope: "private" },
    },
    (uri) => read(uri, (id) => `/company/${id}/available-regions`)
  );

  server.registerResource(
    "domains",
    "kinsta://domains",
    {
      title: "DNS Domains",
      description: "DNS zones managed by Kinsta DNS",
      mimeType: json,
      cacheHint: ACCOUNT,
    },
    (uri) =>
      read(
        uri,
        () => "/domains",
        (company) => ({ company })
      )
  );

  server.registerResource(
    "site-details",
    template("kinsta://sites/{site_id}", "site_id", fetchSites, ""),
    {
      title: "Site Details",
      description: "One Kinsta site",
      mimeType: json,
      cacheHint: ACCOUNT,
    },
    (uri, { site_id }) => {
      const id = checkedId(uri, site_id);
      return read(uri, () => `/sites/${id}`);
    }
  );

  server.registerResource(
    "site-environments",
    template(
      "kinsta://sites/{site_id}/environments",
      "site_id",
      fetchSites,
      "_environments"
    ),
    {
      title: "Site Environments",
      description: "Environments of a Kinsta site",
      mimeType: json,
      cacheHint: ACCOUNT,
    },
    (uri, { site_id }) => {
      const id = checkedId(uri, site_id);
      return read(uri, () => `/sites/${id}/environments`);
    }
  );

  server.registerResource(
    "dns-records",
    template(
      "kinsta://domains/{domain_id}/dns-records",
      "domain_id",
      fetchDomains,
      "_dns"
    ),
    {
      title: "DNS Records",
      description: "DNS records of a Kinsta DNS domain",
      mimeType: json,
      cacheHint: ACCOUNT,
    },
    (uri, { domain_id }) => {
      const id = checkedId(uri, domain_id);
      return read(uri, () => `/domains/${id}/dns-records`);
    }
  );
}
