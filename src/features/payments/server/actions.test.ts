import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  publicEnv: { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" },
  serverEnv: () => ({ RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "s" }),
}));
const getUser = vi.fn();
const rpc = vi.fn();
let sessionRow: unknown;
let pendingRow: unknown;
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    rpc,
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "gt", "not"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data: t === "class_sessions" ? sessionRow : pendingRow, error: null });
      return q;
    },
  }),
}));
const adminUpdate = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ update: (row: unknown) => ({ eq: (_c: string, id: string) => adminUpdate(row, id) }) }),
  }),
}));
const createOrder = vi.fn();
vi.mock("../razorpay", () => ({ createOrder: (...a: unknown[]) => createOrder(...a) }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const { startPaidBooking } = await import("./actions");
const SESSION = "d0000000-0000-0000-0000-000000000001";
const HOLD = new Date(Date.now() + 10 * 60_000).toISOString();

describe("startPaidBooking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@b.com" } } });
    sessionRow = { price_paise: 99900, title: "Session 1" };
    pendingRow = null;
    adminUpdate.mockResolvedValue({ error: null });
  });

  it("sends signed-out users to login", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(startPaidBooking({ sessionId: SESSION, slug: "build-ai-agents-live" })).rejects.toThrow(/REDIRECT:\/login/);
  });

  it("holds a seat, creates an order for the DB amount and stores the order id with the service role", async () => {
    rpc.mockResolvedValue({ data: { id: "b1", status: "pending", amount_paise: 99900, hold_expires_at: HOLD }, error: null });
    createOrder.mockResolvedValue({ id: "order_1" });
    const res = await startPaidBooking({ sessionId: SESSION, slug: "build-ai-agents-live" });
    expect(rpc).toHaveBeenCalledWith("book_session", { p_session_id: SESSION });
    expect(createOrder).toHaveBeenCalledWith(
      { amountPaise: 99900, receipt: "b1", notes: { booking_id: "b1", session_id: SESSION } },
      { keyId: "rzp_test_x", keySecret: "s" },
    );
    expect(adminUpdate).toHaveBeenCalledWith({ razorpay_order_id: "order_1" }, "b1");
    expect(res).toEqual({
      status: "checkout",
      checkout: expect.objectContaining({ keyId: "rzp_test_x", orderId: "order_1", amountPaise: 99900, email: "a@b.com", holdExpiresAt: HOLD }),
    });
  });

  it("releases the seat when Razorpay order creation fails", async () => {
    rpc.mockImplementation(async (fn: string) =>
      fn === "book_session"
        ? { data: { id: "b1", status: "pending", amount_paise: 99900, hold_expires_at: HOLD }, error: null }
        : { data: null, error: null },
    );
    createOrder.mockRejectedValue(new Error("Razorpay 401"));
    const res = await startPaidBooking({ sessionId: SESSION, slug: "build-ai-agents-live" });
    expect(rpc).toHaveBeenCalledWith("cancel_booking", { p_booking_id: "b1" });
    expect(res).toEqual({ status: "error", message: "Payments aren't available right now. Please try again later." });
  });

  it("resumes an existing unexpired pending booking instead of failing with already_booked", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "already_booked" } });
    pendingRow = { id: "b1", amount_paise: 99900, razorpay_order_id: "order_1", hold_expires_at: HOLD };
    const res = await startPaidBooking({ sessionId: SESSION, slug: "build-ai-agents-live" });
    expect(createOrder).not.toHaveBeenCalled();
    expect(res).toEqual({ status: "checkout", checkout: expect.objectContaining({ orderId: "order_1" }) });
  });

  it("maps RPC errors like session_full", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "session_full" } });
    const res = await startPaidBooking({ sessionId: SESSION, slug: "build-ai-agents-live" });
    expect(res).toEqual({ status: "error", message: "Session full. Every seat has been taken." });
  });

  it("refuses free sessions", async () => {
    sessionRow = { price_paise: 0, title: "Free" };
    const res = await startPaidBooking({ sessionId: SESSION, slug: "ai-foundations" });
    expect(res.status).toBe("error");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects malformed input", async () => {
    const res = await startPaidBooking({ sessionId: "nope", slug: "x" });
    expect(res.status).toBe("error");
  });
});
