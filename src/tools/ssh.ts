import { z } from "zod";
import type { ToolDef } from "./define.js";
import { bool, done, envId, flag, list, obj, siteId, str } from "./schemas.js";

export const sshTools: ToolDef[] = [
  {
    name: "kinsta_environments_ssh_status",
    title: "Get SSH Status",
    description: "Check whether SFTP/SSH access is enabled.",
    effect: "read",
    path: "/sites/environments/{env_id}/ssh/get-status",
    input: { env_id: envId },
    output: obj({
      environment: obj({
        active_container: obj({ is_ssh_enabled: bool }),
      }),
    }),
  },
  {
    name: "kinsta_environments_ssh_toggle",
    title: "Enable or Disable SSH",
    description:
      "Turn SFTP/SSH access on or off. Turning it off cuts off deployments and users that rely on it.",
    effect: "write",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/ssh/set-status",
    input: { env_id: envId, is_enabled: flag("Whether access is enabled.") },
    output: done,
  },
  {
    name: "kinsta_environments_ssh_password-access",
    title: "Set SSH Password Access",
    description: "Turn SFTP/SSH password authentication on or off.",
    effect: "write",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/ssh/set-password-status",
    input: {
      env_id: envId,
      is_enabled: flag("Whether passwords are accepted."),
    },
    output: done,
  },
  {
    name: "kinsta_environments_ssh_generate-password",
    title: "Generate SSH Password",
    description:
      "Replace the SFTP/SSH password; the old one stops working. Read the new one with kinsta_environments_ssh_password.",
    effect: "destructive",
    method: "POST",
    path: "/sites/environments/{env_id}/ssh/generate-password",
    input: { env_id: envId },
    output: done,
  },
  {
    name: "kinsta_environments_ssh_password",
    title: "Get SSH Password",
    description:
      "Return the current SFTP/SSH password in plain text. It is a secret; show it only when the user asks.",
    effect: "read",
    path: "/sites/environments/{env_id}/ssh/password",
    input: { env_id: envId },
    output: obj({ environment: obj({ id: str, sftp_password: str }) }),
  },
  {
    name: "kinsta_environments_ssh_ip-allowlist",
    title: "Get SSH IP Allowlist",
    description: "Get the IP addresses allowed to connect over SFTP/SSH.",
    effect: "read",
    path: "/sites/environments/{env_id}/ssh/get-allowed-ips",
    input: { env_id: envId },
    output: obj({
      environment: obj({
        active_container: obj({ sftp_ip_allowlist: list(str) }),
      }),
    }),
  },
  {
    name: "kinsta_environments_ssh_ip-allowlist_update",
    title: "Replace SSH IP Allowlist",
    description:
      "Replace the whole SFTP/SSH allowlist. Addresses left out, possibly your own, are locked out.",
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/ssh/set-allowed-ips",
    input: {
      env_id: envId,
      ip_allowlist: z
        .array(z.string())
        .describe("Complete list of allowed IP addresses."),
    },
    output: done,
  },
  {
    name: "kinsta_environments_ssh_config",
    title: "Get SSH Config",
    description:
      "Get the SFTP/SSH host, port, username and command. The password is not included.",
    effect: "read",
    path: "/sites/{site_id}/environments/{env_id}/ssh/config",
    input: { site_id: siteId, env_id: envId },
    output: obj({
      host: str,
      port: str,
      user: str,
      name: str,
      ssh_command: str,
    }),
  },
  {
    name: "kinsta_environments_ssh_password-expiration",
    title: "Set SSH Password Expiration",
    description: "Set how long the SFTP/SSH password stays valid.",
    effect: "write",
    idempotent: true,
    method: "POST",
    path: "/sites/environments/{env_id}/ssh/change-expiration-interval",
    input: {
      env_id: envId,
      exp_interval: z
        .enum(["hours_24", "days_7", "days_30", "days_90", "never"])
        .describe("Validity period."),
    },
    output: done,
  },
];
