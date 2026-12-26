import { z } from "zod";
import type { ToolDef } from "./define.js";
import { accepted, ASYNC, envId, flag, id, text } from "./schemas.js";

export const edgeCdnTools: ToolDef[] = [
  {
    name: "kinsta_edge-cache_clear",
    title: "Clear Edge Cache",
    description: `Clear the edge cache of an environment, or of one URL. The live site is slower until it refills. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/sites/edge-caching/clear",
    input: {
      environment_id: envId,
      url: text(
        "Only clear this URL on a domain of the environment."
      ).optional(),
      clear_subdirectories: flag(
        "With url, also clear the paths below it."
      ).optional(),
    },
    output: accepted,
  },
  {
    name: "kinsta_edge-cache_toggle",
    title: "Turn Edge Caching On or Off",
    description: `Enable or disable edge caching, which affects live site speed and load. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: "/sites/edge-caching/status",
    input: { environment_id: envId, enabled: flag("Whether it is on.") },
    output: accepted,
  },
  {
    name: "kinsta_cdn_clear-cache",
    title: "Clear CDN Cache",
    description: `Clear the CDN cache so files are fetched from the site again. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "POST",
    path: "/sites/cdn/clear-cache",
    input: {
      environment_id: envId,
      cdn_cache_id: id("cdn_cache_id from kinsta_environments_list."),
    },
    output: accepted,
  },
  {
    name: "kinsta_cdn_image-optimization",
    title: "Set CDN Image Optimization",
    description: `Set the CDN image optimization mode of an environment. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: "/sites/cdn/image-optimization",
    input: {
      environment_id: envId,
      image_optimization_type: z
        .enum(["off", "lossy", "lossless"])
        .describe("Optimization mode."),
    },
    output: accepted,
  },
];
