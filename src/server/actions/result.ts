import { ZodError } from "zod";
import { ActionError } from "@/server/auth";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string> };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(error: string, fields?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, fields };
}

/** Maps thrown errors to a typed result; never leaks internals to the client. */
export function toFailure(e: unknown): ActionResult<never> {
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of e.issues) fields[issue.path.join(".")] = issue.message;
    return fail("invalid_input", fields);
  }
  if (e instanceof ActionError) return fail(e.code);
  // Next.js redirects/notFound are thrown errors that must propagate.
  if (e && typeof e === "object" && "digest" in e && typeof (e as { digest: unknown }).digest === "string" && (e as { digest: string }).digest.startsWith("NEXT_")) throw e;
  console.error("[action]", e);
  return fail("server_error");
}
