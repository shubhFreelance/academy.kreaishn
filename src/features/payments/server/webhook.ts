import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import { verifyWebhookSignature } from "../razorpay";
import { alertAdmin } from "./alerts";

const paymentEntity = z.object({
  id: z.string().min(1),
  order_id: z.string().min(1),
  amount: z.number().int().nonnegative(),
});
const webhookSchema = z.object({
  event: z.string().min(1),
  payload: z.object({ payment: z.object({ entity: paymentEntity }).optional() }).passthrough(),
});

const OUTCOMES = ["confirmed", "already_confirmed", "amount_mismatch", "refund_required", "not_found"] as const;

export type WebhookResult = { status: number; body: Record<string, unknown> };

export async function handleRazorpayWebhook(rawBody: string, headers: Headers): Promise<WebhookResult> {
  if (!verifyWebhookSignature(rawBody, headers.get("x-razorpay-signature"), serverEnv().RAZORPAY_WEBHOOK_SECRET)) {
    return { status: 401, body: { error: "invalid signature" } };
  }
  const eventId = headers.get("x-razorpay-event-id");
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { error: "invalid json" } };
  }
  const parsed = webhookSchema.safeParse(json);
  const payment = parsed.success ? parsed.data.payload.payment?.entity : undefined;
  if (!eventId || !parsed.success || (parsed.data.event === "payment.captured" && !payment)) {
    return { status: 400, body: { error: "invalid payload" } };
  }

  const db = createAdminClient();
  // Claim the event id first: a duplicate means Razorpay is retrying something we already handled.
  const { error: claimError } = await db
    .from("payment_events")
    .insert({ id: eventId, event_type: parsed.data.event, payload: json as NonNullable<Json> });
  if (claimError?.code === "23505") return { status: 200, body: { ok: true, duplicate: true } };
  if (claimError) return { status: 500, body: { error: "could not record event" } };

  if (parsed.data.event !== "payment.captured" || !payment) return { status: 200, body: { ok: true } };

  const { data: outcome, error } = await db.rpc("confirm_booking", {
    p_order_id: payment.order_id,
    p_payment_id: payment.id,
    p_amount_paise: payment.amount,
  });
  if (error || !OUTCOMES.includes(outcome as (typeof OUTCOMES)[number])) {
    await db.from("payment_events").delete().eq("id", eventId); // release the claim so the retry is processed
    return { status: 500, body: { error: "confirmation failed" } };
  }

  const { data: booking } = await db.from("bookings").select("id").eq("razorpay_order_id", payment.order_id).maybeSingle();
  await db.from("payment_events").update({ outcome, booking_id: booking?.id ?? null }).eq("id", eventId);

  if (outcome === "amount_mismatch" || outcome === "refund_required" || outcome === "not_found") {
    await alertAdmin(outcome, {
      eventId,
      orderId: payment.order_id,
      paymentId: payment.id,
      amountPaise: payment.amount,
      bookingId: booking?.id ?? null,
    });
  }
  return { status: 200, body: { ok: true, outcome } };
}
