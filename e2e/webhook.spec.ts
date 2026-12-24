import { createHmac, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Real server + real local DB. Razorpay itself is simulated: we sign payloads with the webhook secret.
const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const SESSION_20_SEATS = "d0000000-0000-0000-0000-000000000001"; // ₹999
const SESSION_1_SEAT = "d0000000-0000-0000-0000-000000000002"; // ₹1,999

async function newUser() {
  const { data, error } = await admin().auth.admin.createUser({ email: `wh-${randomUUID()}@example.com`, email_confirm: true });
  if (error) throw error;
  return data.user.id;
}

/**
 * A pending booking holding a seat, as startPaidBooking would leave it.
 * With `expired: true` it is a lapsed booking whose seat was already released.
 */
async function pendingBooking(sessionId: string, amount: number, opts: { holdExpired?: boolean; expired?: boolean } = {}) {
  const db = admin();
  const userId = await newUser();
  const orderId = `order_${randomUUID().slice(0, 14)}`;
  if (!opts.expired) {
    const { data: s } = await db.from("class_sessions").select("seats_booked").eq("id", sessionId).single();
    const { error } = await db.from("class_sessions").update({ seats_booked: s!.seats_booked + 1 }).eq("id", sessionId);
    if (error) throw error;
  }
  const { data, error } = await db
    .from("bookings")
    .insert({
      session_id: sessionId,
      user_id: userId,
      status: opts.expired ? "expired" : "pending",
      amount_paise: amount,
      razorpay_order_id: orderId,
      hold_expires_at: new Date(Date.now() + (opts.holdExpired || opts.expired ? -60_000 : 15 * 60_000)).toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;
  return { bookingId: data.id, orderId, userId };
}

function capturedEvent(orderId: string, amount: number) {
  return {
    id: `evt_${randomUUID()}`,
    body: JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: `pay_${randomUUID().slice(0, 14)}`, order_id: orderId, amount, currency: "INR", status: "captured" } } },
    }),
  };
}

function post(request: APIRequestContext, evt: { id: string; body: string }, signature?: string) {
  return request.post("/api/webhooks/razorpay", {
    data: evt.body,
    headers: {
      "content-type": "application/json",
      "x-razorpay-event-id": evt.id,
      "x-razorpay-signature": signature ?? createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!).update(evt.body).digest("hex"),
    },
  });
}

const statusOf = async (bookingId: string) =>
  (await admin().from("bookings").select("status").eq("id", bookingId).single()).data!.status;

test.describe.configure({ mode: "serial" });

test("valid signature confirms the booking", async ({ request }) => {
  const b = await pendingBooking(SESSION_20_SEATS, 99900);
  const res = await post(request, capturedEvent(b.orderId, 99900));
  expect(res.status()).toBe(200);
  expect(await statusOf(b.bookingId)).toBe("confirmed");
});

test("bad signature is rejected with 401 and changes nothing", async ({ request }) => {
  const b = await pendingBooking(SESSION_20_SEATS, 99900);
  const evt = capturedEvent(b.orderId, 99900);
  const res = await post(request, evt, createHmac("sha256", "wrong-secret").update(evt.body).digest("hex"));
  expect(res.status()).toBe(401);
  expect(await statusOf(b.bookingId)).toBe("pending");
  const { count } = await admin().from("payment_events").select("id", { count: "exact", head: true }).eq("id", evt.id);
  expect(count).toBe(0);
});

test("a replayed event is acknowledged once and not processed twice", async ({ request }) => {
  const b = await pendingBooking(SESSION_20_SEATS, 99900);
  const evt = capturedEvent(b.orderId, 99900);
  expect((await post(request, evt)).status()).toBe(200);
  const replay = await post(request, evt);
  expect(replay.status()).toBe(200);
  expect(await replay.json()).toEqual({ ok: true, duplicate: true });
  const { count } = await admin().from("payment_events").select("id", { count: "exact", head: true }).eq("id", evt.id);
  expect(count).toBe(1);
  expect(await statusOf(b.bookingId)).toBe("confirmed");
});

test("amount mismatch does not confirm and is recorded", async ({ request }) => {
  const b = await pendingBooking(SESSION_20_SEATS, 99900);
  const evt = capturedEvent(b.orderId, 100);
  expect((await post(request, evt)).status()).toBe(200);
  expect(await statusOf(b.bookingId)).toBe("pending");
  const { data } = await admin().from("payment_events").select("outcome").eq("id", evt.id).single();
  expect(data!.outcome).toBe("amount_mismatch");
});

test("late payment after hold expiry: re-takes a free seat, else refund_required", async ({ request }) => {
  const db = admin();
  // Payer's hold lapses and the sweeper frees the only seat.
  const late = await pendingBooking(SESSION_1_SEAT, 199900, { holdExpired: true });
  await db.rpc("expire_stale_bookings");
  expect(await statusOf(late.bookingId)).toBe("expired");

  // Seat still free -> the late payment wins it back.
  expect((await post(request, capturedEvent(late.orderId, 199900))).status()).toBe(200);
  expect(await statusOf(late.bookingId)).toBe("confirmed");

  // A second late payer finds the seat taken -> refund_required, booking stays unconfirmed.
  const second = await pendingBooking(SESSION_1_SEAT, 199900, { expired: true });
  const evt = capturedEvent(second.orderId, 199900);
  expect((await post(request, evt)).status()).toBe(200);
  expect(await statusOf(second.bookingId)).toBe("expired");
  const { data } = await db.from("payment_events").select("outcome").eq("id", evt.id).single();
  expect(data!.outcome).toBe("refund_required");
});
