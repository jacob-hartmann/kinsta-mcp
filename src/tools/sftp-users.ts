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

export const sftpUserTools: ToolDef[] = [
  {
    name: "kinsta_sftp-users_list",
    title: "List SFTP Users",
    description:
      "List an environment's additional SFTP accounts and their port. Passwords are not included.",
    effect: "read",
    path: "/sites/environments/{env_id}/additional-sftp-accounts",
    input: { env_id: envId },
    output: obj({
      environment: obj({
        additional_sftp_accounts: list(
          obj({
            id: str,
            username: str,
            root_directory: str,
            is_active: bool,
            permission: str,
          })
        ),
        container_info: obj({ additional_sftp_accounts_port: str }),
      }),
    }),
  },
  {
    name: "kinsta_sftp-users_toggle",
    title: "Enable or Disable SFTP Users",
    description: `Turn additional SFTP accounts on or off; off cuts access for all of them. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: "/sites/environments/{env_id}/additional-sftp-accounts/toggle-status",
    input: { env_id: envId, enabled: flag("Whether the accounts are on.") },
    output: accepted,
  },
  {
    name: "kinsta_sftp-users_add",
    title: "Add SFTP User",
    description: `Create an additional SFTP account. The password is sent to Kinsta and never logged. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/additional-sftp-accounts",
    input: {
      env_id: envId,
      username: text("Username of the new account."),
      password: z
        .string()
        .min(16)
        .describe("Password, at least 16 characters. Secret."),
      root_directory: text("Directory it can access (default /).").optional(),
      permission: z
        .enum(["read", "write"])
        .optional()
        .describe("Access level (default read)."),
    },
    output: accepted,
  },
  {
    name: "kinsta_sftp-users_remove",
    title: "Remove SFTP User",
    description: `Delete an additional SFTP account. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/sites/environments/additional-sftp-accounts/{sftp_account_id}",
    input: {
      sftp_account_id: id("Account id from kinsta_sftp-users_list."),
    },
    output: accepted,
  },
];
