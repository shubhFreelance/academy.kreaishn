import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const exchangeCodeForSession = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession } }),
}));

const { GET } = await import("./route");
const call = (qs: string) => GET(new NextRequest(`http://localhost:3000/auth/callback${qs}`));

describe("GET /auth/callback", () => {
  beforeEach(() => exchangeCodeForSession.mockReset());

  it("exchanges the code and redirects to next", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const res = await call("?code=abc&next=%2Fcourses%2Fx");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(res.headers.get("location")).toBe("http://localhost:3000/courses/x");
  });

  it("defaults to /dashboard and ignores external next", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const res = await call("?code=abc&next=https%3A%2F%2Fevil.com");
    expect(res.headers.get("location")).toBe("http://localhost:3000/dashboard");
  });

  it("sends the user to /login with an error when the code is missing or invalid", async () => {
    expect((await call("")).headers.get("location")).toBe("http://localhost:3000/login?error=auth");
    exchangeCodeForSession.mockResolvedValue({ error: { message: "bad code" } });
    expect((await call("?code=bad")).headers.get("location")).toBe("http://localhost:3000/login?error=auth");
  });
});
