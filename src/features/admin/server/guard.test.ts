import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const single = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { requireAdmin, isAdmin } = await import("./guard");

describe("requireAdmin", () => {
  beforeEach(() => vi.clearAllMocks());

  it("404s anonymous users", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");
  });

  it("404s students", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    single.mockResolvedValue({ data: { role: "student" }, error: null });
    await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");
    expect(await isAdmin()).toBe(false);
  });

  it("returns the client for admins", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "a1" } } });
    single.mockResolvedValue({ data: { role: "admin" }, error: null });
    const { supabase, userId } = await requireAdmin();
    expect(userId).toBe("a1");
    expect(supabase).toBeDefined();
  });
});
