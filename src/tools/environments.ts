import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  any,
  ASYNC,
  bool,
  done,
  envId,
  flag,
  list,
  num,
  obj,
  siteId,
  str,
  text,
} from "./schemas.js";
import { environment, wordpressInput } from "./sites.js";

const newName = text("Name of the new environment.");
const isPremium = flag("true for premium staging, false for standard staging.");
const sourceEnv = text("ID of the source environment.");

const allocation = {
  thread_count: z.number().int().min(1).describe("Number of PHP threads."),
  thread_memory: z
    .number()
    .int()
    .min(1)
    .describe("Memory per PHP thread in MB."),
};

const redirectRule = z.object({
  from: text("Source path or pattern to redirect from."),
  to: text("Target URL or path."),
  type: z
    .enum(["permanent", "redirect"])
    .describe("permanent is HTTP 301, redirect is HTTP 302."),
  domain: z
    .string()
    .nullable()
    .describe("Domain the rule applies to, or null for all domains."),
  traffic_from_city: z
    .string()
    .nullable()
    .optional()
    .describe("Limit to visitors from this city, or null."),
  traffic_from_country: z
    .string()
    .nullable()
    .optional()
    .describe("Limit to visitors from this country code, or null."),
  traffic_from_country_name: z
    .string()
    .nullable()
    .optional()
    .describe("Name of that country, or null."),
  displayed_location: z
    .string()
    .nullable()
    .optional()
    .describe("Location as shown in MyKinsta, or null."),
});

const redirectRuleOut = obj({
  from: str,
  to: str,
  type: str,
  domain: str,
  traffic_from_country: str,
  traffic_from_country_name: str,
  traffic_from_city: str,
  displayed_location: str,
});

const WP_COMMANDS =
  "admin, cache, cap, cli, comment, config, core, cron, db, dist-archive, embed, eval, eval-file, export, find, help, i18n, import, language, maintenance-mode, media, menu, network, option, package, plugin, post, post-type, profile, rewrite, role, scaffold, search-replace, server, shell, sidebar, site, super-admin, taxonomy, term, theme, transient, user, widget";

const file = obj({ name: str, path: str, children: list(any) });

export const environmentTools: ToolDef[] = [
  {
    name: "kinsta_environments_list",
    title: "List Environments",
    description:
      "List a site's environments with their IDs, domains, PHP version, SSH connection and cache IDs.",
    effect: "read",
    path: "/sites/{site_id}/environments",
    input: { site_id: siteId },
    output: obj({ site: obj({ environments: list(environment) }) }),
  },
  {
    name: "kinsta_environments_create",
    title: "Create Environment",
    description: `Create a staging environment with a fresh WordPress install. Premium staging is a paid add-on. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/{site_id}/environments",
    input: {
      site_id: siteId,
      display_name: newName,
      is_premium: isPremium,
      ...wordpressInput,
      wordpress_plugin_edd: flag(
        "Deprecated by Kinsta. Install Easy Digital Downloads."
      ).optional(),
    },
    output: accepted,
  },
  {
    name: "kinsta_environments_create-plain",
    title: "Create Plain Environment",
    description: `Create an empty staging environment without WordPress. Premium staging is a paid add-on. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/{site_id}/environments/plain",
    input: { site_id: siteId, display_name: newName, is_premium: isPremium },
    output: accepted,
  },
  {
    name: "kinsta_environments_clone",
    title: "Clone Environment",
    description: `Create a staging environment as a copy of an existing one, files and database included. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/{site_id}/environments/clone",
    input: {
      site_id: siteId,
      display_name: newName
        .max(12)
        .describe("Name of the new environment, at most 12 characters."),
      is_premium: isPremium,
      source_env_id: sourceEnv,
    },
    output: accepted,
  },
  {
    name: "kinsta_environments_push",
    title: "Push Environment",
    description: `Copy files and/or database from one environment to another. This overwrites the target, which may be the live website; back it up first. ${ASYNC}`,
    effect: "destructive",
    method: "PUT",
    path: "/sites/{site_id}/environments",
    input: {
      site_id: siteId,
      source_env_id: sourceEnv,
      target_env_id: text("ID of the environment to overwrite."),
      push_db: z
        .boolean()
        .default(true)
        .describe("Replace all tables of the target database."),
      push_files: z
        .boolean()
        .default(true)
        .describe("Replace files of the target."),
      run_search_and_replace: z
        .boolean()
        .default(true)
        .describe("Rewrite source URLs to target URLs in the pushed database."),
      push_files_option: z
        .enum(["ALL_FILES", "SPECIFIC_FILES"])
        .default("ALL_FILES")
        .describe("Which files push_files copies."),
      file_list: z
        .array(z.string())
        .optional()
        .describe(
          "Relative paths to push with SPECIFIC_FILES, from kinsta_environments_files."
        ),
    },
    output: accepted,
  },
  {
    name: "kinsta_environments_delete",
    title: "Delete Environment",
    description: `Permanently delete an environment with its files and database. Cannot be undone. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/sites/environments/{env_id}",
    input: { env_id: envId },
    output: accepted,
  },
  {
    name: "kinsta_environments_php-allocation",
    title: "Change PHP Allocation (Premium Staging)",
    description: `Set PHP threads and memory of one premium staging environment, within the site's PHP memory pool. Not available on all plans. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/change-environment-php-allocation",
    input: { env_id: envId, ...allocation },
    output: accepted,
  },
  {
    name: "kinsta_environments_php-allocation-site",
    title: "Change PHP Allocation (Site)",
    description: `Set PHP threads and memory for the live and standard staging environments, which affects the live website. Not available on all plans. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "POST",
    path: "/sites/{site_id}/change-site-php-allocation",
    input: { site_id: siteId, ...allocation },
    output: accepted,
  },
  {
    name: "kinsta_environments_webroot",
    title: "Change Webroot Subfolder",
    description: `Serve the site from a subfolder of its default web root. A wrong folder takes the website down. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/change-webroot-subfolder",
    input: {
      env_id: envId,
      web_root_subfolder: z
        .string()
        .regex(/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]*$/)
        .max(255)
        .describe("Subfolder starting with /, or / for the default web root."),
      clear_all_cache: z
        .boolean()
        .default(true)
        .describe("Clear caches after the change."),
      refresh_plugins_and_themes: z
        .boolean()
        .default(true)
        .describe("Refresh the plugin and theme lists after the change."),
    },
    output: accepted,
  },
  {
    name: "kinsta_environments_files",
    title: "List Environment Files",
    description:
      "List the top folders of an environment, two levels deep. The paths can be used in a selective push.",
    effect: "read",
    path: "/sites/environments/{env_id}/file-list",
    input: { env_id: envId },
    output: obj({ environment: obj({ id: str, file_list: list(file) }) }),
  },
  {
    name: "kinsta_environments_clear-all-cache",
    title: "Clear All Caches",
    description: `Clear the server, CDN and edge caches of an environment. The site is slower until the caches refill. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/clear-all-cache",
    input: { env_id: envId },
    output: accepted,
  },
  {
    name: "kinsta_environments_redirects",
    title: "Get Redirect Rules",
    description:
      "Get one page of an environment's redirect rules and the total count.",
    effect: "read",
    path: "/sites/environments/{env_id}/redirect-rules",
    input: {
      env_id: envId,
      limit: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Rules per page (default 10)."),
      index: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Page number, starting at 1 (default 1)."),
      key: z
        .enum(["domain", "from", "to", "type"])
        .optional()
        .describe("Field to sort by (default domain)."),
      order: z
        .enum(["ascend", "descend"])
        .optional()
        .describe("Sort direction (default ascend)."),
      search_query: text("Text to filter the rules by.").optional(),
      regex_search: z
        .enum(["true", "false"])
        .optional()
        .describe("true treats search_query as a regular expression."),
    },
    output: obj({
      environment: obj({
        id: str,
        container_info: obj({
          redirect_rules: obj({
            rules: list(redirectRuleOut),
            redirect_rules_count: num,
          }),
        }),
      }),
      warning: str,
    }),
  },
  {
    name: "kinsta_environments_redirects_update",
    title: "Update Redirect Rules",
    description:
      "Change the live redirect rules. NEW adds rules_to_update, UPDATE replaces the one rule in rules_to_update with new_value, DELETE removes rules_to_update, DELETE_ALL removes every rule.",
    effect: "destructive",
    method: "POST",
    path: "/sites/environments/{env_id}/redirect-rules",
    input: {
      env_id: envId,
      action_type: z
        .enum(["NEW", "UPDATE", "DELETE", "DELETE_ALL"])
        .describe("What to do."),
      rules_to_update: z
        .array(redirectRule)
        .optional()
        .describe(
          "NEW: rules to add. UPDATE: the one existing rule to replace. DELETE: existing rules to remove, with the values returned by kinsta_environments_redirects."
        ),
      new_value: redirectRule
        .optional()
        .describe("UPDATE only: the replacement rule."),
    },
    output: done,
  },
  {
    name: "kinsta_environments_wp-cli",
    title: "Run WP-CLI Command",
    description: `Run one WP-CLI command, which can change the site and its database. Rate limited. ${ASYNC.slice(0, -1)}, whose data holds the output.`,
    effect: "destructive",
    method: "POST",
    path: "/sites/environments/{env_id}/run-wp-cli-command",
    input: {
      env_id: envId,
      wp_command: z
        .string()
        .max(5000)
        .regex(
          /^wp\s[a-zA-Z0-9_\-./:=@'\s]+$/,
          "Must start with wp. Only letters, digits, spaces, single quotes and _ - . / : = @ are allowed"
        )
        .describe(
          `Command such as "wp core version". No double quotes, pipes, redirects, ; or &&. Allowed top-level commands: ${WP_COMMANDS}.`
        ),
    },
    output: accepted,
  },
  {
    name: "kinsta_environments_phpmyadmin",
    title: "Get phpMyAdmin Login Link",
    description:
      "Create a temporary phpMyAdmin login URL. The URL grants database access, so treat it as a secret. Rate limited.",
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/pma-login-token",
    input: { env_id: envId },
    output: obj({ url: str, expires_at: num }),
  },
  {
    name: "kinsta_environments_wpa_login-url",
    title: "Get WP Admin Login Link",
    description:
      "Create a passwordless wp-admin login link for an existing WordPress user. The link is a secret. Rate limited.",
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/wpa-login-url",
    input: {
      env_id: envId,
      email: z.email().describe("Email of the WordPress user."),
    },
    output: obj({ login_link: str }),
  },
  {
    name: "kinsta_environments_wpa_create-user",
    title: "Create WP Admin User",
    description:
      "Create a WordPress administrator. No password is returned; use kinsta_environments_wpa_login-url to sign in. Rate limited.",
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/wpa-create-user",
    input: {
      env_id: envId,
      email: z.email().describe("Email of the new administrator."),
      first_name: text("First name."),
      last_name: text("Last name."),
    },
    output: obj({ create_wp_admin_user: bool }),
  },
  {
    name: "kinsta_environments_wpa_user-exists",
    title: "Check WP Admin User",
    description:
      "Check whether a WordPress administrator with this email exists. Rate limited.",
    effect: "read",
    path: "/sites/environments/{env_id}/wpa-user-exists",
    input: {
      env_id: envId,
      email: z.email().describe("Email to look up."),
    },
    output: obj({ has_wp_admin_user: bool }),
  },
];
