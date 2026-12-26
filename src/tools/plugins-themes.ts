import { z } from "zod";
import type { ToolDef } from "./define.js";
import {
  accepted,
  ASYNC,
  bool,
  envId,
  list,
  obj,
  str,
  text,
} from "./schemas.js";

const item = obj({
  name: str,
  title: str,
  status: str,
  version: str,
  update: str,
  update_version: str,
  update_status: str,
  is_version_vulnerable: bool,
  is_update_version_vulnerable: bool,
  auto_update_type: str,
});

/** The four tools that exist identically for plugins and themes. */
function tools(kind: "plugin" | "theme"): ToolDef[] {
  const kinds = `${kind}s` as const;
  const title = kind === "plugin" ? "Plugin" : "Theme";
  const path = `/sites/environments/{env_id}/${kinds}`;
  const slug = text(
    `${title} slug, the name returned by kinsta_${kinds}_list-wp.`
  );
  return [
    {
      name: `kinsta_${kinds}_list`,
      title: `List ${title}s (deprecated)`,
      description: `Deprecated by Kinsta: use kinsta_${kinds}_list-wp, which adds vulnerability flags and filters. Lists ${kinds} installed on an environment.`,
      effect: "read",
      path,
      input: { env_id: envId },
      output: obj({
        environment: obj({
          id: str,
          container_info: obj({
            id: str,
            [`wp_${kinds}`]: obj({ data: list(item) }),
          }),
        }),
      }),
    },
    {
      name: `kinsta_${kinds}_list-wp`,
      title: `List WordPress ${title}s`,
      description: `List ${kinds} on an environment with versions, available updates and vulnerability flags.`,
      effect: "read",
      path: `/sites/environments/{env_id}/wp-${kinds}`,
      getBody: true,
      input: {
        env_id: envId,
        status: z
          .enum(["active", "inactive"])
          .optional()
          .describe("Only this activation status."),
        column: z
          .enum(["vulnerable", "updatesAvailable"])
          .optional()
          .describe(`Only vulnerable ${kinds}, or those with updates.`),
      },
      output: obj({
        environment: obj({
          [kinds]: obj({ items: list(item), last_updated_at: str }),
        }),
      }),
    },
    {
      name: `kinsta_${kinds}_update`,
      title: `Update ${title}`,
      description: `Update one ${kind} to a version, overwriting its files on the site. ${ASYNC}`,
      effect: "destructive",
      idempotent: true,
      method: "PUT",
      path,
      input: {
        env_id: envId,
        name: slug,
        update_version: text("Version to update to."),
      },
      output: accepted,
    },
    {
      name: `kinsta_${kinds}_bulk-update`,
      title: `Bulk Update ${title}s`,
      description: `Update several ${kinds} on an environment, overwriting their files. ${ASYNC}`,
      effect: "destructive",
      idempotent: true,
      method: "PUT",
      path: `${path}/bulk-update`,
      input: {
        env_id: envId,
        [kinds]: z
          .array(z.object({ name: slug }))
          .min(1)
          .describe(`The ${kinds} to update.`),
      },
      output: accepted,
    },
  ];
}

export const pluginThemeTools: ToolDef[] = [
  ...tools("plugin"),
  ...tools("theme"),
];
