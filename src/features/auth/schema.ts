import { z } from "zod";

export const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

export const DEFAULT_AFTER_LOGIN = "/dashboard";

/** Only same-site relative paths; anything else (absolute, protocol-relative, backslash tricks) falls back. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return DEFAULT_AFTER_LOGIN;
  }
  return next;
}

export const PROTECTED_PREFIXES = ["/dashboard", "/admin"] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
