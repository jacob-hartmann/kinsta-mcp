/**
 * Tool groups and the two variables that narrow them:
 * KINSTA_TOOLSETS (comma-separated group names) and KINSTA_READ_ONLY.
 */
import type { McpServer } from "@modelcontextprotocol/server";
import { analyticsTools } from "./analytics.js";
import { backupTools } from "./backups.js";
import { botProtectionTools } from "./bot-protection.js";
import { companyTools } from "./company.js";
import { registerTool, type ToolDef } from "./define.js";
import { dnsTools } from "./dns.js";
import { domainTools } from "./domains.js";
import { edgeCdnTools } from "./edge-cdn.js";
import { environmentTools } from "./environments.js";
import { generalTools } from "./general.js";
import { inviteTools } from "./invites.js";
import { labelTools } from "./labels.js";
import { logTools } from "./logs.js";
import { pluginThemeTools } from "./plugins-themes.js";
import { sftpUserTools } from "./sftp-users.js";
import { siteOperationTools } from "./site-tools.js";
import { siteTools } from "./sites.js";
import { sshTools } from "./ssh.js";
import { sslTools } from "./ssl.js";

/** Order here is the order of tools/list. */
export const TOOLSETS: Record<string, ToolDef[]> = {
  general: generalTools,
  company: companyTools,
  invites: inviteTools,
  labels: labelTools,
  dns: dnsTools,
  sites: siteTools,
  environments: environmentTools,
  ssh: sshTools,
  "site-tools": siteOperationTools,
  "plugins-themes": pluginThemeTools,
  domains: domainTools,
  ssl: sslTools,
  "edge-cdn": edgeCdnTools,
  "sftp-users": sftpUserTools,
  "bot-protection": botProtectionTools,
  analytics: analyticsTools,
  backups: backupTools,
  logs: logTools,
};

/** @throws {Error} on a group name that does not exist. */
export function selectTools(env: NodeJS.ProcessEnv = process.env): ToolDef[] {
  const valid = Object.keys(TOOLSETS);
  const requested = (env["KINSTA_TOOLSETS"] ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  const unknown = requested.filter((name) => !valid.includes(name));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown KINSTA_TOOLSETS value: ${unknown.join(", ")}. Valid groups: ${valid.join(", ")}.`
    );
  }
  const readOnly = env["KINSTA_READ_ONLY"] === "true";
  return Object.entries(TOOLSETS)
    .filter(([group]) => requested.length === 0 || requested.includes(group))
    .flatMap(([, tools]) => tools)
    .filter((tool) => !readOnly || tool.effect === "read");
}

export function registerTools(server: McpServer): void {
  for (const tool of selectTools()) registerTool(server, tool);
}
