import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const rpc = vi.fn();
let sessionRow: { data: unknown; error: unknown } = { data: null, error: null };
const sessionQuery = {
  select: () => sessionQuery,
  eq: () => sessionQuery,
  maybeSingle: async () => sessionRow,
};
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser }, rpc, from: () => sessionQuery }),
}));
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => refresh() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const { bookFreeSession } = await import("./actions");
const SESSION = "d0000000-0000-0000-0000-000000000003";
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

describe("bookFreeSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    sessionRow = { data: { price_paise: 0 }, error: null };
  });

  it("sends signed-out users to login and back to the course", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(bookFreeSession(undefined, form({ sessionId: SESSION, slug: "ai-foundations" }))).rejects.toThrow(
      "REDIRECT:/login?next=%2Fcourses%2Fai-foundations",
    );
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a malformed session id", async () => {
    const state = await bookFreeSession(undefined, form({ sessionId: "x", slug: "ai-foundations" }));
    expect(state).toEqual({ status: "error", message: expect.any(String) });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("books through the book_session RPC and refreshes the page", async () => {
    rpc.mockResolvedValue({ data: { id: "b1", status: "confirmed" }, error: null });
    const state = await bookFreeSession(undefined, form({ sessionId: SESSION, slug: "ai-foundations" }));
    expect(rpc).toHaveBeenCalledWith("book_session", { p_session_id: SESSION });
    expect(state).toEqual({ status: "booked" });
    expect(refresh).toHaveBeenCalled();
  });

  it("maps RPC errors to friendly messages", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "session_full" } });
    const state = await bookFreeSession(undefined, form({ sessionId: SESSION, slug: "ai-foundations" }));
    expect(state).toEqual({ status: "error", message: "Session full. Every seat has been taken." });
    expect(refresh).toHaveBeenCalled();
  });

  it("refuses paid sessions (they go through Razorpay checkout)", async () => {
    sessionRow = { data: { price_paise: 99900 }, error: null };
    const state = await bookFreeSession(undefined, form({ sessionId: SESSION, slug: "build-ai-agents-live" }));
    expect(state?.status).toBe("error");
    expect(rpc).not.toHaveBeenCalled();
  });
});
