import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser }, rpc }) }));
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => refresh() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
const alertAdmin = vi.fn();
vi.mock("@/features/payments/server/alerts", () => ({ alertAdmin: (...a: unknown[]) => alertAdmin(...a) }));

const { cancelBooking } = await import("./actions");
const ID = "b0000000-0000-4000-8000-000000000001";
const form = (id = ID) => {
  const fd = new FormData();
  fd.set("bookingId", id);
  return fd;
};

describe("cancelBooking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  });

  it("requires a signed-in user", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(cancelBooking(undefined, form())).rejects.toThrow("REDIRECT:/login?next=%2Fdashboard");
  });

  it("rejects a malformed id without calling the RPC", async () => {
    expect((await cancelBooking(undefined, form("x")))?.status).toBe("error");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("cancels through the cancel_booking RPC and refreshes", async () => {
    rpc.mockResolvedValue({ data: { id: ID, status: "cancelled", amount_paise: 0, razorpay_payment_id: null }, error: null });
    expect(await cancelBooking(undefined, form())).toEqual({ status: "cancelled" });
    expect(rpc).toHaveBeenCalledWith("cancel_booking", { p_booking_id: ID });
    expect(refresh).toHaveBeenCalled();
    expect(alertAdmin).not.toHaveBeenCalled();
  });

  it("alerts the admin to refund a cancelled paid booking", async () => {
    rpc.mockResolvedValue({ data: { id: ID, status: "cancelled", amount_paise: 99900, razorpay_payment_id: "pay_1" }, error: null });
    await cancelBooking(undefined, form());
    expect(alertAdmin).toHaveBeenCalledWith("cancelled_paid", expect.objectContaining({ bookingId: ID, paymentId: "pay_1", amountPaise: 99900 }));
  });

  it.each([
    ["session_started", /already started/i],
    ["forbidden", /not allowed/i],
    ["booking_not_cancellable", /can.t be cancelled/i],
  ])("maps %s", async (code, re) => {
    rpc.mockResolvedValue({ data: null, error: { message: code } });
    const res = await cancelBooking(undefined, form());
    expect(res?.status === "error" && res.message).toMatch(re);
  });
});
