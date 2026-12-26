import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  any,
  ASYNC,
  bool,
  flag,
  list,
  obj,
  siteId,
  str,
  text,
} from "./schemas.js";

const newName = text("Name of the new site as shown in MyKinsta.");
const region = text("Region value from kinsta_company_regions.");

export const domain = obj({ id: str, name: str, type: str, site_id: str });

export const environment = obj({
  id: str,
  name: str,
  display_name: str,
  is_premium: bool,
  is_blocked: bool,
  web_root: str,
  wordpress_version: str,
  id_edge_cache: str,
  cdn_cache_id: str,
  image_optimization_type: str,
  is_opt_out_from_automatic_php_update: bool,
  is_additional_sftp_accounts_enabled: bool,
  domains: list(domain),
  primaryDomain: domain,
  ssh_connection: any,
  container_info: obj({ id: str, php_engine_version: str }),
});

/** WordPress install fields shared by site and environment creation. */
export const wordpressInput = {
  site_title: text("WordPress site title."),
  admin_email: z.email().describe("Email of the WordPress admin user."),
  admin_user: text("Username of the WordPress admin user."),
  admin_password: text("Password of the WordPress admin user."),
  wp_language: text("WordPress locale, for example en_US."),
  is_multisite: flag("Install as a multisite network.").optional(),
  is_subdomain_multisite: flag(
    "For multisite: true for subdomains, false for subdirectories."
  ).optional(),
  woocommerce: flag("Deprecated by Kinsta. Install WooCommerce.").optional(),
  wordpressseo: flag("Deprecated by Kinsta. Install Yoast SEO.").optional(),
};

export const siteTools: ToolDef[] = [
  {
    name: "kinsta_sites_list",
    title: "List Sites",
    description:
      "List the company's WordPress sites, optionally with their environments.",
    effect: "read",
    path: "/sites",
    company: "company",
    input: {
      include_environments: flag(
        "Also return each site's environments, domains and SSH connection."
      ).optional(),
    },
    output: obj({
      company: obj({
        sites: list(
          obj({
            id: str,
            name: str,
            display_name: str,
            status: str,
            site_labels: list(any),
            environments: list(environment),
          })
        ),
      }),
    }),
  },
  {
    name: "kinsta_sites_get",
    title: "Get Site",
    description: "Get one site with a short list of its environments.",
    effect: "read",
    path: "/sites/{site_id}",
    input: { site_id: siteId },
    output: obj({
      site: obj({
        id: str,
        name: str,
        display_name: str,
        company_id: str,
        status: str,
        environments: list(environment),
      }),
    }),
  },
  {
    name: "kinsta_sites_create",
    title: "Create Site",
    description: `Create a site with WordPress installed. Adds a billable site; limited to 5 requests per minute. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites",
    company: "company",
    input: {
      display_name: newName,
      region,
      install_mode: z
        .literal("new")
        .default("new")
        .describe(
          "Deprecated by Kinsta but still required: new installs WordPress."
        ),
      ...wordpressInput,
    },
    output: accepted,
  },
  {
    name: "kinsta_sites_create-plain",
    title: "Create Plain Site",
    description: `Create a site with an empty live environment and no WordPress, for example to migrate into. Adds a billable site. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/plain",
    company: "company",
    input: { display_name: newName, region },
    output: accepted,
  },
  {
    name: "kinsta_sites_clone",
    title: "Clone Site",
    description: `Create a new site as a copy of an existing environment's files and database. Adds a billable site. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/clone",
    company: "company",
    input: {
      display_name: newName,
      source_env_id: text("ID of the environment to copy."),
    },
    output: accepted,
  },
  {
    name: "kinsta_sites_delete",
    title: "Delete Site",
    description: `Permanently delete a site with all its environments, files and databases. Cannot be undone. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/sites/{site_id}",
    input: { site_id: siteId },
    output: accepted,
  },
  {
    name: "kinsta_sites_reset",
    title: "Reset Site",
    description: `Delete the site's files and database and replace them with a fresh WordPress install. The content is lost and cannot be restored by this call. ${ASYNC}`,
    effect: "destructive",
    method: "POST",
    path: "/sites/{site_id}/reset-site",
    input: {
      site_id: siteId,
      admin_password: text("Admin password of the fresh installation."),
    },
    output: accepted,
  },
];
