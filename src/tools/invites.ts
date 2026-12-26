import { z } from "zod";
import { companyRole, siteCapabilities } from "./company.js";
import type { ToolDef } from "./define.js";
import { accepted, ASYNC, id, list, obj, str } from "./schemas.js";

const emails = z
  .array(z.email())
  .min(1)
  .describe("Email addresses of the people to invite.");

export const inviteTools: ToolDef[] = [
  {
    name: "kinsta_invites_list",
    title: "List Pending Invites",
    description:
      "List invitations that have not been accepted yet, with the roles they grant.",
    effect: "read",
    path: "/company/{company_id}/pending-invites",
    output: obj({
      company: obj({
        id: str,
        pending_invitations: list(
          obj({
            id: str,
            email: str,
            status: str,
            capabilities: list(
              obj({ company_id: str, site_id: str, role: str, type: str })
            ),
          })
        ),
      }),
    }),
  },
  {
    name: "kinsta_invites_company",
    title: "Invite Users to Company",
    description: `Email invitations that grant a company-wide role once accepted. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/company/{company_id}/company-invites",
    input: { emails, role: companyRole },
    output: accepted,
  },
  {
    name: "kinsta_invites_sites",
    title: "Invite Users to Sites",
    description: `Email invitations that grant access to specific sites once accepted. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/company/{company_id}/site-invites",
    input: { emails, site_capabilities: siteCapabilities },
    output: accepted,
  },
  {
    name: "kinsta_invites_cancel",
    title: "Cancel Invite",
    description: `Cancel a pending invitation. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/company/{company_id}/invites/{invite_id}",
    input: { invite_id: id("Invite ID, from kinsta_invites_list.") },
    output: accepted,
  },
];
