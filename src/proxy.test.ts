import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUser = vi.fn();
const roleOf = vi.fn(async () => ({ data: { role: "student" }, error: null }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ single: roleOf }) }) }),
  }),
}));

const isPublishedSlug = vi.fn(async (slug: string) => slug === "ai-foundations");
vi.mock("@/features/catalog/server/published-slugs", () => ({ isPublishedSlug: (s: string) => isPublishedSlug(s) }));

const { proxy } = await import("./proxy");
const req = (path: string) => new NextRequest(new URL(path, "http://localhost:3000"));

describe("proxy", () => {
  beforeEach(() => getUser.mockReset());

  it.each(["/dashboard", "/dashboard/bookings", "/admin", "/admin/courses"])(
    "redirects anonymous users from %s to /login with next",
    async (path) => {
      getUser.mockResolvedValue({ data: { user: null } });
      const res = await proxy(req(path));
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location")!);
      expect(location.pathname).toBe("/login");
      expect(location.searchParams.get("next")).toBe(path);
    },
  );

  it.each(["/admin", "/admin/courses/x", "/admin/sessions/y/bookings.csv"])("sends students away from %s", async (path) => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    roleOf.mockResolvedValueOnce({ data: { role: "student" }, error: null });
    const res = await proxy(req(path));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("lets admins into /admin", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "a1" } } });
    roleOf.mockResolvedValueOnce({ data: { role: "admin" }, error: null });
    const res = await proxy(req("/admin"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("lets signed-in users through to /dashboard", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await proxy(req("/dashboard"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("does not block public pages", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(req("/courses/ai-foundations"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("rewrites unknown or draft course slugs to the static 404 page", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(req("/courses/does-not-exist"));
    // The rewrite target is prerendered as notFound(), which is what sends the 404 status.
    expect(res.headers.get("x-middleware-rewrite")).toMatch(/\/page-not-found$/);
  });

  it("only checks direct course pages, not the catalog", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    isPublishedSlug.mockClear();
    const res = await proxy(req("/courses"));
    expect(res.status).toBe(200);
    expect(isPublishedSlug).not.toHaveBeenCalled();
  });

  it("sends signed-in users away from /login", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await proxy(req("/login"));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });
});
