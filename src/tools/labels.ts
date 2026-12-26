import { z } from "zod";
import type { ToolDef } from "./define.js";
import { accepted, ASYNC, list, num, obj, str } from "./schemas.js";

const name = z
  .string()
  .max(20)
  .regex(/\S/, "Must not be only spaces")
  .describe("Label name, at most 20 characters.");
const labelId = z
  .number()
  .int()
  .describe("Label ID, the label_id from kinsta_labels_list.");

export const labelTools: ToolDef[] = [
  {
    name: "kinsta_labels_list",
    title: "List Site Labels",
    description:
      "List the company's site labels and the sites that carry each one.",
    effect: "read",
    path: "/company/{company_id}/labels",
    output: obj({
      labels: list(
        obj({ label_id: num, label_name: str, site_names: list(str) })
      ),
    }),
  },
  {
    name: "kinsta_labels_add",
    title: "Add Site Label",
    description: `Create a site label. It is not assigned to any site. ${ASYNC}`,
    effect: "write",
    method: "POST",
    path: "/company/{company_id}/labels",
    input: { name },
    output: accepted,
  },
  {
    name: "kinsta_labels_rename",
    title: "Rename Site Label",
    description: `Rename a site label; sites keep it under the new name. ${ASYNC}`,
    effect: "write",
    idempotent: true,
    method: "PUT",
    path: "/company/{company_id}/labels/{label_id}",
    input: { label_id: labelId, name },
    output: accepted,
  },
  {
    name: "kinsta_labels_delete",
    title: "Delete Site Label",
    description: `Delete a site label and remove it from every site that carries it. ${ASYNC}`,
    effect: "destructive",
    idempotent: true,
    method: "DELETE",
    path: "/company/{company_id}/labels/{label_id}",
    input: { label_id: labelId },
    output: accepted,
  },
];
