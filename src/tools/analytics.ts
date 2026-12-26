import { z } from "zod";
import type { ToolDef } from "./define.js";
import { any, envId, list, num, obj, siteId, str } from "./schemas.js";

const date = (edge: string): z.ZodOptional<z.ZodString> =>
  z
    .string()
    .describe(
      `${edge} of a custom period (YYYY-MM-DD or ISO 8601). Use from and to together instead of time_span.`
    )
    .optional();

const period = {
  env_id: envId,
  time_span: z
    .enum(["24_hours", "7_days", "30_days", "60_days"])
    .optional()
    .describe("Period ending now (default 7_days)."),
  from: date("Start"),
  to: date("End"),
};

const series = obj({
  analytics: obj({
    analytics_response: obj({
      key: str,
      data: list(
        obj({
          name: str,
          total: num,
          views: str,
          ip: str,
          value: str,
          response_code: str,
          dataset: list(any),
          data: list(any),
        })
      ),
    }),
  }),
});

function environmentTool(
  suffix: string,
  title: string,
  description: string,
  endpoint = suffix,
  output: z.ZodType = series
): ToolDef {
  return {
    name: `kinsta_analytics_${suffix}`,
    title,
    description,
    effect: "read",
    path: `/sites/environments/{env_id}/analytics/${endpoint}`,
    company: "company_id",
    input: period,
    output,
  };
}

function usageTool(
  segment: string,
  title: string,
  description: string,
  field: string,
  value: string
): ToolDef {
  return {
    name: `kinsta_analytics_${segment}-usage`,
    title,
    description,
    effect: "read",
    path: `/sites/{site_id}/usage/${segment}/this-month`,
    input: { site_id: siteId },
    output: obj({
      site: obj({ id: str, [field]: obj({ [value]: num }) }),
    }),
  };
}

const labelled = { label: str, total: num };
const overTime = (key: string): z.ZodType =>
  list(
    obj({
      [key]: str,
      ...labelled,
      timeline: list(obj({ date: str, requests: num })),
    })
  );

export const analyticsTools: ToolDef[] = [
  environmentTool(
    "visits",
    "Get Visit Analytics",
    "Visits (unique IPs) of an environment over a period."
  ),
  usageTool(
    "visits",
    "Get Monthly Visit Usage",
    "This month's billable visits of a site.",
    "this_month_usage",
    "visits"
  ),
  environmentTool(
    "bandwidth",
    "Get Bandwidth Analytics",
    "Server bandwidth of an environment over a period."
  ),
  usageTool(
    "bandwidth",
    "Get Monthly Bandwidth Usage",
    "This month's billable server bandwidth of a site.",
    "this_month_usage",
    "bandwidth"
  ),
  environmentTool(
    "cdn-bandwidth",
    "Get CDN Bandwidth Analytics",
    "CDN bandwidth of an environment over a period."
  ),
  usageTool(
    "cdn-bandwidth",
    "Get Monthly CDN Bandwidth Usage",
    "This month's billable CDN bandwidth of a site.",
    "this_month_cdn_usage",
    "bandwidth"
  ),
  {
    ...environmentTool(
      "disk-space",
      "Get Disk Space Analytics",
      "Daily disk space use of an environment.",
      "diskspace"
    ),
    input: {
      ...period,
      time_span: z
        .enum(["7_days", "30_days", "60_days"])
        .optional()
        .describe("Period ending now (default 7_days)."),
      time_zone: z
        .string()
        .regex(/^-?(0[0-9]|1[0-4]):00$/)
        .describe(
          "Whole-hour UTC offset such as 02:00 or -05:00, for daily points."
        ),
    },
  },
  environmentTool(
    "top-countries",
    "Top Countries",
    "Countries sending the most requests."
  ),
  environmentTool(
    "top-cities",
    "Top Cities",
    "Cities sending the most requests."
  ),
  environmentTool(
    "top-client-ips",
    "Top Client IPs",
    "Client IP addresses sending the most requests."
  ),
  environmentTool(
    "top-asns",
    "Top ASNs",
    "Networks (ASNs) sending the most requests."
  ),
  environmentTool(
    "top-browsers",
    "Top Browsers",
    "Browsers sending the most requests."
  ),
  environmentTool(
    "top-hosts",
    "Top Hosts",
    "Host names receiving the most requests."
  ),
  environmentTool(
    "top-referrers",
    "Top Referrers",
    "Referrers of the most requests."
  ),
  environmentTool(
    "top-uas",
    "Top User Agents",
    "User agents sending the most requests."
  ),
  environmentTool(
    "visits-dispersion",
    "Visit Dispersion",
    "Share of visits by device type per day."
  ),
  environmentTool(
    "response-codes",
    "Response Codes",
    "Requests per HTTP response code over time, to spot error spikes."
  ),
  environmentTool(
    "bot-requests",
    "Bot Traffic Over Time",
    "Requests per traffic type over time.",
    "bot-protection/requests",
    obj({ analytics: obj({ requests_over_time: overTime("traffic_type") }) })
  ),
  environmentTool(
    "bot-results",
    "Bot Protection Results",
    "Allowed, challenged and blocked requests over time.",
    "bot-protection/protection-results",
    obj({
      analytics: obj({ protection_results_over_time: overTime("result") }),
    })
  ),
  environmentTool(
    "bot-breakdown",
    "Bot Traffic Breakdown",
    "Top paths, user agents, countries and IPs per traffic type.",
    "bot-protection/top-breakdown",
    obj({
      analytics: obj({
        top_requests_breakdown: list(
          obj({ traffic_type: str, ...labelled, breakdowns: any })
        ),
      }),
    })
  ),
  environmentTool(
    "bot-traffic-flow",
    "Bot Traffic Flow",
    "Totals per traffic type and how bot protection handled them.",
    "bot-protection/traffic-flow",
    obj({
      analytics: obj({
        traffic_flow: obj({
          traffic_types: list(obj({ traffic_type: str, ...labelled })),
          results: list(obj({ result: str, ...labelled })),
          flows: any,
        }),
      }),
    })
  ),
];
