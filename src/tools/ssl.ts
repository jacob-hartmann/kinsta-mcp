import { z } from "zod";
import type { ToolDef } from "./define.js";
import { accepted, ASYNC, bool, envId, id, list, obj, str } from "./schemas.js";

const siteDomainIds = z
  .array(id("Site domain ID, from kinsta_domains_list."))
  .min(1)
  .describe("Site domains the certificate applies to.");

export const sslTools: ToolDef[] = [
  {
    name: "kinsta_ssl_get",
    title: "Get SSL Certificate Status",
    description:
      "Show for each domain whether a custom certificate is used and when it expires.",
    effect: "read",
    path: "/sites/environments/{env_id}/ssl-certificates",
    input: { env_id: envId },
    output: obj({
      ssl_certificates: list(
        obj({
          site_domain_id: str,
          name: str,
          ssl: obj({ is_custom: bool, expires_on: str }),
        })
      ),
    }),
  },
  {
    name: "kinsta_ssl_create",
    title: "Install Custom SSL Certificate",
    description: `Install a custom certificate on domains, replacing what they serve. The private key is sent to Kinsta and never logged. ${ASYNC}`,
    effect: "destructive",
    method: "POST",
    path: "/sites/environments/{env_id}/ssl-certificates",
    input: {
      env_id: envId,
      site_domain_ids: siteDomainIds,
      private_key: z
        .string()
        .min(1)
        .describe("PEM private key matching the certificate. Secret."),
      certificate: z
        .string()
        .min(1)
        .describe("PEM certificate chain, domain certificate first."),
    },
    output: accepted,
  },
  {
    name: "kinsta_ssl_delete",
    title: "Remove Custom SSL Certificate",
    description: `Remove the custom certificate from domains. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/sites/environments/{env_id}/ssl-certificates",
    input: { env_id: envId, site_domain_ids: siteDomainIds },
    output: accepted,
  },
];
