import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "whsec_test";
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ RAZORPAY_WEBHOOK_SECRET: SECRET }) }));

const insert = vi.fn();
const update = vi.fn();
const del = vi.fn();
const rpc = vi.fn();
const bookingLookup = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc,
    from: (table: string) => {
      if (table === "payment_events") {
        return {
          insert: (row: unknown) => insert(row),
          update: (row: unknown) => ({ eq: (_c: string, id: string) => update(row, id) }),
          delete: () => ({ eq: (_c: string, id: string) => del(id) }),
        };
      }
      return { select: () => ({ eq: (_c: string, v: string) => ({ maybeSingle: () => bookingLookup(v) }) }) };
    },
  }),
}));
const alertAdmin = vi.fn();
vi.mock("./alerts", () => ({ alertAdmin: (...a: unknown[]) => alertAdmin(...a) }));

const { handleRazorpayWebhook } = await import("./webhook");

const captured = (amount = 99900) =>
  JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount, currency: "INR", status: "captured" } } },
  });
const headers = (body: string, sig?: string) =>
  new Headers({
    "x-razorpay-signature": sig ?? createHmac("sha256", SECRET).update(body).digest("hex"),
    "x-razorpay-event-id": "evt_1",
  });

describe("handleRazorpayWebhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insert.mockResolvedValue({ error: null });
    update.mockResolvedValue({ error: null });
    del.mockResolvedValue({ error: null });
    bookingLookup.mockResolvedValue({ data: { id: "b1" }, error: null });
  });

  it("401s on a bad signature without touching the database", async () => {
    const body = captured();
    const res = await handleRazorpayWebhook(body, headers(body, "0".repeat(64)));
    expect(res.status).toBe(401);
    expect(insert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("confirms the booking for a captured payment using the paid amount", async () => {
    rpc.mockResolvedValue({ data: "confirmed", error: null });
    const body = captured();
    const res = await handleRazorpayWebhook(body, headers(body));
    expect(res.status).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id: "evt_1", event_type: "payment.captured" }));
    expect(rpc).toHaveBeenCalledWith("confirm_booking", { p_order_id: "order_1", p_payment_id: "pay_1", p_amount_paise: 99900 });
    expect(update).toHaveBeenCalledWith({ outcome: "confirmed", booking_id: "b1" }, "evt_1");
    expect(alertAdmin).not.toHaveBeenCalled();
  });

  it("treats a replayed event id as already handled", async () => {
    insert.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    const body = captured();
    const res = await handleRazorpayWebhook(body, headers(body));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, duplicate: true });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(["amount_mismatch", "refund_required"])("alerts the admin on %s", async (outcome) => {
    rpc.mockResolvedValue({ data: outcome, error: null });
    const body = captured(100);
    const res = await handleRazorpayWebhook(body, headers(body));
    expect(res.status).toBe(200);
    expect(alertAdmin).toHaveBeenCalledWith(outcome, expect.objectContaining({ orderId: "order_1", paymentId: "pay_1", amountPaise: 100 }));
  });

  it("releases the event claim and 500s when confirmation fails, so Razorpay retries", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "db down" } });
    const body = captured();
    const res = await handleRazorpayWebhook(body, headers(body));
    expect(res.status).toBe(500);
    expect(del).toHaveBeenCalledWith("evt_1");
  });

  it("records other events without confirming anything", async () => {
    const body = JSON.stringify({ event: "payment.failed", payload: { payment: { entity: { id: "pay_2", order_id: "order_1", amount: 99900 } } } });
    const res = await handleRazorpayWebhook(body, headers(body));
    expect(res.status).toBe(200);
    expect(insert).toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("400s on a signed but malformed payload", async () => {
    const body = '{"event":"payment.captured","payload":{}}';
    const res = await handleRazorpayWebhook(body, headers(body));
    expect(res.status).toBe(400);
  });
});
