import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  ASYNC,
  bool,
  envId,
  list,
  num,
  obj,
  str,
  text,
  userId,
} from "./schemas.js";

const backupId = z
  .number()
  .int()
  .describe("Backup ID, the id from kinsta_backups_list.");

export const backupTools: ToolDef[] = [
  {
    name: "kinsta_backups_list",
    title: "List Backups",
    description:
      "List the restorable backups (scheduled, manual, system) of an environment.",
    effect: "read",
    path: "/sites/environments/{env_id}/backups",
    input: { env_id: envId },
    output: obj({
      environment: obj({
        display_name: str,
        backups: list(
          obj({ id: num, name: str, note: str, type: str, created_at: num })
        ),
      }),
    }),
  },
  {
    name: "kinsta_backups_downloadable",
    title: "List Downloadable Backups",
    description:
      "List generated backup archives and their download links, which grant access to the site's data.",
    effect: "read",
    path: "/sites/environments/{env_id}/downloadable-backups",
    input: { env_id: envId },
    output: obj({
      environment: obj({
        display_name: str,
        downloadable_backups: list(
          obj({
            id: str,
            created_at: num,
            expires_at: num,
            download_link: str,
            is_generation_in_progress: bool,
          })
        ),
      }),
    }),
  },
  {
    name: "kinsta_backups_create",
    title: "Create Backup",
    description: `Create a manual backup of files and database. Manual backups have a plan limit. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/manual-backups",
    input: {
      env_id: envId,
      tag: text("Label for the backup.").optional(),
    },
    output: accepted,
  },
  {
    name: "kinsta_backups_restore",
    title: "Restore Backup",
    description: `Restore a backup, overwriting the target environment's files and database, which may be the live website. ${ASYNC}`,
    effect: "destructive",
    method: "POST",
    path: "/sites/environments/{target_env_id}/backups/restore",
    input: {
      target_env_id: envId.describe("ID of the environment to overwrite."),
      backup_id: backupId,
      notified_user_id: userId.describe(
        "User ID to notify, from kinsta_company_users."
      ),
    },
    output: accepted,
  },
  {
    name: "kinsta_backups_delete",
    title: "Delete Backup",
    description: `Permanently delete a backup. Cannot be undone. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/sites/environments/backups/{backup_id}",
    input: { backup_id: backupId },
    output: accepted,
  },
  {
    name: "kinsta_backups_create-downloadable",
    title: "Create Downloadable Backup",
    description: `Generate a downloadable archive. There is a waiting period between requests. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/sites/environments/{env_id}/downloadable-backups",
    input: { env_id: envId },
    output: accepted,
  },
  {
    name: "kinsta_backups_next-downloadable",
    title: "Get Next Downloadable Backup Time",
    description:
      "Check whether a downloadable backup can be generated now, and if not, when.",
    effect: "read",
    path: "/sites/environments/{env_id}/next-downloadable-backup-available",
    input: { env_id: envId },
    output: obj({ is_backup_available: bool, reset_at: str }),
  },
];
