import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  ASYNC,
  done,
  envId,
  flag,
  list,
  obj,
  str,
  text,
} from "./schemas.js";

export const siteOperationTools: ToolDef[] = [
  {
    name: "kinsta_tools_clear-cache",
    title: "Clear Site Cache",
    description: `Clear the server-side page cache (not CDN or edge). The live site is slower until it refills. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/sites/tools/clear-cache",
    input: { environment_id: envId },
    output: accepted,
  },
  {
    name: "kinsta_tools_restart-php",
    title: "Restart PHP",
    description: `Restart the PHP engine. Requests in progress can be interrupted. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/tools/restart-php",
    input: { environment_id: envId },
    output: accepted,
  },
  {
    name: "kinsta_tools_php-version",
    title: "Change PHP Version",
    description: `Change the PHP version of an environment. Incompatible code can break the website. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: "/sites/tools/modify-php-version",
    input: {
      environment_id: envId,
      php_version: text("Version without the php prefix, for example 8.3."),
      is_opt_out_from_automatic_php_update: flag(
        "Exclude from Kinsta's automatic PHP updates."
      ).optional(),
    },
    output: accepted,
  },
  {
    name: "kinsta_tools_denied-ips",
    title: "Get Denied IPs",
    description: "Get the IP addresses and ranges blocked on an environment.",
    effect: "read",
    path: "/sites/tools/denied-ips",
    input: { environment_id: envId },
    output: obj({ environment: obj({ id: str, ip_list: list(str) }) }),
  },
  {
    name: "kinsta_tools_denied-ips_update",
    title: "Replace Denied IPs",
    description:
      "Replace the whole denied IP list; entries left out are unblocked. A wrong range blocks real visitors.",
    effect: "destructive",
    idempotent: true,
    method: "PUT",
    path: "/sites/tools/denied-ips",
    input: {
      environment_id: envId,
      ip_list: z
        .array(z.string())
        .describe("Complete list of IPv4/IPv6 addresses and IPv4 CIDR ranges."),
    },
    output: done,
  },
  {
    name: "kinsta_tools_force-https_get",
    title: "Get Force HTTPS Status",
    description: "Get whether HTTP requests are redirected to HTTPS.",
    effect: "read",
    path: "/sites/environments/{env_id}/force-https-status",
    input: { env_id: envId },
    output: obj({ force_https_status: str }),
  },
  {
    name: "kinsta_tools_force-https_set",
    title: "Set Force HTTPS Status",
    description: `Change how the live site redirects HTTP to HTTPS. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/force-https-status",
    input: {
      env_id: envId,
      type: z
        .enum(["ENABLED_FOR_ALL", "ENABLED_REDIRECT_TO_PRIMARY", "DISABLED"])
        .describe(
          "Redirect on the requested domain, to the primary domain, or not at all."
        ),
    },
    output: accepted,
  },
  {
    name: "kinsta_tools_search-and-replace",
    title: "Search and Replace",
    description: `Search the database and, with perform_replacement, overwrite every match. Without it this is a dry run; back up first. ${ASYNC}`,
    effect: "destructive",
    method: "POST",
    path: "/sites/tools/search-and-replace",
    input: {
      environment_id: envId,
      search: text("Text to search for."),
      replace: text("Replacement text."),
      perform_replacement: z
        .boolean()
        .default(false)
        .describe("true changes the database; false is a dry run."),
      is_clear_cache: z
        .boolean()
        .default(false)
        .describe("Also clear the cache."),
    },
    output: accepted,
  },
];
