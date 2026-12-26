import { z } from "zod";
import type { ToolDef } from "./define.js";
import { accepted, ASYNC, bool, envId, id, list, obj, str } from "./schemas.js";

const path = "/sites/environments/{env_id}/bot-protection";
const status = z
  .enum(["enabled", "disabled"])
  .describe("Whether the setting is on.");

export const botProtectionTools: ToolDef[] = [
  {
    name: "kinsta_bot-protection_level",
    title: "Get Bot Protection Level",
    description: "Get the bot protection level of an environment.",
    effect: "read",
    path: `${path}/level`,
    input: { env_id: envId },
    output: obj({ bot_protection: obj({ id: str, level: str }) }),
  },
  {
    name: "kinsta_bot-protection_level_set",
    title: "Set Bot Protection Level",
    description: `Set how aggressively bots are filtered. Stricter levels can challenge or block real visitors and integrations. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: `${path}/level`,
    input: {
      env_id: envId,
      level: z
        .enum([
          "block-malicious-traffic",
          "block-automations",
          "challenge-bots",
          "challenge-everyone",
        ])
        .describe("Levels in order of strictness."),
    },
    output: accepted,
  },
  {
    name: "kinsta_bot-protection_ai-crawlers",
    title: "Get AI Crawler Blocking",
    description: "Check whether AI crawlers are blocked.",
    effect: "read",
    path: `${path}/ai-crawlers`,
    input: { env_id: envId },
    output: obj({
      bot_protection: obj({ id: str, ai_crawlers_blocking: str }),
    }),
  },
  {
    name: "kinsta_bot-protection_ai-crawlers_set",
    title: "Set AI Crawler Blocking",
    description: `Block (enabled) or allow (disabled) AI crawlers. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: `${path}/ai-crawlers`,
    input: { env_id: envId, status },
    output: accepted,
  },
  {
    name: "kinsta_bot-protection_wp-automations",
    title: "Get WordPress Automations Setting",
    description:
      "Check whether typical WordPress automations pass bot protection.",
    effect: "read",
    path: `${path}/wp-automations`,
    input: { env_id: envId },
    output: obj({ bot_protection: obj({ id: str, wp_automations: str }) }),
  },
  {
    name: "kinsta_bot-protection_wp-automations_set",
    title: "Set WordPress Automations Setting",
    description: `Allow typical WordPress automations through bot protection; disabled can break cron and integrations. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: `${path}/wp-automations`,
    input: { env_id: envId, status },
    output: accepted,
  },
  {
    name: "kinsta_bot-protection_exception-rules",
    title: "List Bot Protection Exceptions",
    description: "List the bot protection exception rules of an environment.",
    effect: "read",
    path: `${path}/exception-rules`,
    input: { env_id: envId },
    output: obj({
      bot_protection: obj({
        id: str,
        exception_rules: list(
          obj({ id: str, type: str, action: str, value: str })
        ),
        has_custom_waf_rules: bool,
      }),
    }),
  },
  {
    name: "kinsta_bot-protection_exception-rules_add",
    title: "Add Bot Protection Exception",
    description: `Skip, challenge or block requests matching an IP, path, user agent or country. A broad block rule blocks real visitors. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: `${path}/exception-rules`,
    input: {
      env_id: envId,
      type: z
        .enum(["ip", "path", "user_agent", "country"])
        .describe("Request attribute to match."),
      action: z
        .enum(["skip", "challenge", "block"])
        .describe("What happens to matching requests."),
      value: z.string().min(1).describe("Value to match."),
    },
    output: accepted,
  },
  {
    name: "kinsta_bot-protection_exception-rules_remove",
    title: "Remove Bot Protection Exception",
    description: `Remove an exception rule, so matching requests follow the protection level again. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: `${path}/exception-rules`,
    input: {
      env_id: envId,
      exception_rule_id: id(
        "Rule id from kinsta_bot-protection_exception-rules."
      ),
    },
    output: accepted,
  },
];
