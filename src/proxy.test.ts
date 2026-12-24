import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUser = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser } }),
}));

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

  it("lets signed-in users through to /dashboard", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await proxy(req("/dashboard"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("does not block public pages", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(req("/courses/ai-foundations"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("sends signed-in users away from /login", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await proxy(req("/login"));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });
});
