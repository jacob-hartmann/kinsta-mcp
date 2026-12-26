/**
 * Input and output schema building blocks shared by the tool groups.
 */
import { z } from "zod";

// -- Inputs -----------------------------------------------------------------

/** An ID that is safe to place in a URL path. */
export function id(description: string): z.ZodString {
  return z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/, "Contains characters that are not allowed")
    .describe(description);
}

export const envId = id(
  "Environment ID (UUID), from kinsta_environments_list."
);
export const siteId = id("Site ID (UUID), from kinsta_sites_list.");
export const userId = id(
  "User ID (UUID), the user.id from kinsta_company_users."
);

export function text(description: string): z.ZodString {
  return z.string().describe(description);
}

export function flag(description: string): z.ZodBoolean {
  return z.boolean().describe(description);
}

// -- Outputs ----------------------------------------------------------------

type Loose<T extends z.ZodRawShape> = z.ZodObject<
  { [K in keyof T]: z.ZodOptional<z.ZodNullable<T[K]>> },
  z.core.$loose
>;

/**
 * A response object. Every field may be missing or null and unknown fields are
 * kept, so a vendor change or an empty body never fails a call.
 */
export function obj<T extends z.ZodRawShape>(shape: T): Loose<T> {
  return z.looseObject(
    Object.fromEntries(
      Object.entries(shape).map(([key, value]) => [
        key,
        (value as z.ZodType).nullish(),
      ])
    )
  ) as unknown as Loose<T>;
}

export const str = z.string();
export const num = z.number();
export const bool = z.boolean();
export const any = z.unknown();
/** Items may be null, so a mismatching one can be blanked like any field. */
export const list = <T extends z.ZodType>(
  item: T
): z.ZodArray<z.ZodNullable<T>> => z.array(item.nullable());

/** Response of the endpoints that start a background operation. */
export const accepted = obj({
  operation_id: str,
  message: str,
  status: num,
  support_reference_id: num,
  warning: str,
});

/** Response of the endpoints that return `{ "result": null }`. */
export const done = obj({ result: any });

export const ASYNC =
  "Asynchronous: poll the returned operation_id with kinsta_operations_status.";
