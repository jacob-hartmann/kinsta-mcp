import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  ASYNC,
  bool,
  envId,
  flag,
  id,
  list,
  obj,
  str,
  text,
} from "./schemas.js";

const siteDomainId = id("Site domain ID, the id from kinsta_domains_list.");
const record = obj({ name: str, value: str, type: str });

export const domainTools: ToolDef[] = [
  {
    name: "kinsta_domains_list",
    title: "List Site Domains",
    description: "List the domains attached to an environment.",
    effect: "read",
    path: "/sites/environments/{env_id}/domains",
    input: { env_id: envId },
    output: obj({
      environment: obj({
        site_domains: list(
          obj({ id: str, name: str, uses_cloudflare_dns: bool })
        ),
      }),
    }),
  },
  {
    name: "kinsta_domains_add",
    title: "Add Domain",
    description: `Add a domain to an environment, optionally with a custom SSL certificate and key (sent to Kinsta, never logged). Then get DNS records with kinsta_domains_verification. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/domains",
    input: {
      env_id: envId,
      domain_name: text("Domain without protocol, for example example.com."),
      is_wildcardless: flag(
        "Add without a wildcard subdomain (default true)."
      ).optional(),
      add_with_www_subdomain: flag(
        "Also add www. Only with is_wildcardless false."
      ).optional(),
      setup_type: z
        .enum(["quick", "avoid_downtime"])
        .optional()
        .describe(
          "quick adds it now (default); avoid_downtime verifies before DNS moves."
        ),
      custom_ssl_key: text("Private key of a custom certificate.").optional(),
      custom_ssl_cert: text("Custom SSL certificate.").optional(),
    },
    output: accepted,
  },
  {
    name: "kinsta_domains_delete",
    title: "Delete Domains",
    description: `Remove domains from an environment; the site stops answering on them. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/sites/environments/{env_id}/domains",
    input: {
      env_id: envId,
      domain_ids: z
        .array(siteDomainId)
        .min(1)
        .describe("Site domain IDs to remove."),
    },
    output: accepted,
  },
  {
    name: "kinsta_domains_verification",
    title: "Get Verification Records",
    description:
      "Get the DNS records that verify a domain and point it to Kinsta.",
    effect: "read",
    path: "/sites/environments/domains/{site_domain_id}/verification-records",
    input: { site_domain_id: siteDomainId },
    output: obj({
      site_domain: obj({
        verification_records: list(record),
        pointing_records: list(record),
      }),
    }),
  },
  {
    name: "kinsta_domains_set-primary",
    title: "Set Primary Domain",
    description: `Make a domain the WordPress site URL. With run_search_and_replace the database is rewritten too. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "PUT",
    path: "/sites/environments/{env_id}/change-primary-domain",
    input: {
      env_id: envId,
      domain_id: siteDomainId,
      run_search_and_replace: z
        .boolean()
        .default(false)
        .describe("Replace the old domain with the new one in the database."),
    },
    output: accepted,
  },
];
