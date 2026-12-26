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
  str,
  text,
} from "./schemas.js";

const domainId = id(
  "DNS domain ID, the id from kinsta_dns_domains (not a site domain ID)."
);
const type = text("Record type, for example A, AAAA, CNAME, MX or TXT.");
const name = text(
  "Full record name including the domain, for example abc.example.com."
);
const ttl = z.number().int().min(300).describe("Time to live in seconds.");
const records = (description: string): z.ZodArray =>
  z
    .array(
      z.object({ value: text("One record value, such as an IP address.") })
    )
    .describe(description);

export const dnsTools: ToolDef[] = [
  {
    name: "kinsta_dns_domains",
    title: "List DNS Domains",
    description:
      "List the DNS zones managed by Kinsta DNS. For the domains attached to an environment use kinsta_domains_list.",
    effect: "read",
    path: "/domains",
    company: "company",
    output: obj({
      company: obj({
        domains: list(
          obj({ id: str, name: str, site_id: str, is_active: bool })
        ),
      }),
    }),
  },
  {
    name: "kinsta_dns_records",
    title: "List DNS Records",
    description: "List the DNS records of a Kinsta DNS domain.",
    effect: "read",
    path: "/domains/{domain_id}/dns-records",
    input: { domain_id: domainId },
    output: obj({
      domain: obj({
        dns_records: list(
          obj({
            type: str,
            name: str,
            ttl: num,
            resource_records: list(obj({ value: str })),
          })
        ),
      }),
    }),
  },
  {
    name: "kinsta_dns_records_create",
    title: "Create DNS Record",
    description: `Create a DNS record. It takes effect on live DNS. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/domains/{domain_id}/dns-records",
    input: {
      domain_id: domainId,
      type,
      name,
      ttl,
      resource_records: records("Values of the record."),
    },
    output: accepted,
  },
  {
    name: "kinsta_dns_records_update",
    title: "Update DNS Record",
    description: `Change an existing record, found by name and type: add values, remove values or set the TTL. Changes live DNS, so traffic and mail can be affected. ${ASYNC}`,
    effect: "destructive",
    method: "PUT",
    path: "/domains/{domain_id}/dns-records",
    input: {
      domain_id: domainId,
      type,
      name,
      ttl: ttl.optional(),
      new_resource_records: records("Values to add.").optional(),
      removed_resource_records: records("Values to remove.").optional(),
    },
    output: accepted,
  },
  {
    name: "kinsta_dns_records_delete",
    title: "Delete DNS Record",
    description: `Delete a record and all of its values from live DNS, which can take a website or mail offline. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/domains/{domain_id}/dns-records",
    input: { domain_id: domainId, type, name },
    output: accepted,
  },
];
