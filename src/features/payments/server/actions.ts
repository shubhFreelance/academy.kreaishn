"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { serverEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookingErrorMessage, GENERIC_ERROR } from "@/features/booking/errors";
import { bookFormSchema } from "@/features/booking/schema";
import { createOrder } from "../razorpay";

export type CheckoutDetails = {
  keyId: string;
  orderId: string;
  amountPaise: number;
  bookingId: string;
  description: string;
  email: string | null;
  holdExpiresAt: string;
};
export type StartPaidBookingResult = { status: "checkout"; checkout: CheckoutDetails } | { status: "error"; message: string };

/**
 * Hold a seat (book_session) and open a Razorpay order for the amount stored on the booking.
 * Never confirms anything: only the webhook does that.
 */
export async function startPaidBooking(input: { sessionId: string; slug: string }): Promise<StartPaidBookingResult> {
  const parsed = bookFormSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: GENERIC_ERROR };
  const { sessionId, slug } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/courses/${slug}`)}`);

  const { data: session } = await supabase.from("class_sessions").select("price_paise, title").eq("id", sessionId).maybeSingle();
  if (!session) return { status: "error", message: bookingErrorMessage("session_not_bookable") };
  if (session.price_paise === 0) return { status: "error", message: "This session is free. Use the Book button." };

  const { keyId, keySecret } = { keyId: serverEnv().RAZORPAY_KEY_ID, keySecret: serverEnv().RAZORPAY_KEY_SECRET };
  const checkout = (b: { id: string; amount_paise: number; hold_expires_at: string | null }, orderId: string) => ({
    status: "checkout" as const,
    checkout: {
      keyId,
      orderId,
      amountPaise: b.amount_paise,
      bookingId: b.id,
      description: session.title,
      email: user.email ?? null,
      holdExpiresAt: b.hold_expires_at ?? new Date().toISOString(),
    },
  });

  const { data: booking, error } = await supabase.rpc("book_session", { p_session_id: sessionId });
  if (error) {
    if (error.message.includes("already_booked")) {
      // Resume an unexpired pending booking ("complete payment").
      const { data: pending } = await supabase
        .from("bookings")
        .select("id, amount_paise, razorpay_order_id, hold_expires_at")
        .eq("session_id", sessionId)
        .eq("user_id", user.id)
        .eq("status", "pending")
        .gt("hold_expires_at", new Date().toISOString())
        .not("razorpay_order_id", "is", null)
        .maybeSingle();
      if (pending?.razorpay_order_id) return checkout(pending, pending.razorpay_order_id);
    }
    refresh();
    return { status: "error", message: bookingErrorMessage(error.message) };
  }

  try {
    const order = await createOrder(
      { amountPaise: booking.amount_paise, receipt: booking.id, notes: { booking_id: booking.id, session_id: sessionId } },
      { keyId, keySecret },
    );
    const { error: saveError } = await createAdminClient()
      .from("bookings")
      .update({ razorpay_order_id: order.id })
      .eq("id", booking.id);
    if (saveError) throw new Error(`store order id: ${saveError.message}`);
    return checkout(booking, order.id);
  } catch (e) {
    console.error("[payments] startPaidBooking", e);
    await supabase.rpc("cancel_booking", { p_booking_id: booking.id }); // give the seat back
    refresh();
    return { status: "error", message: bookingErrorMessage("payments_unavailable") };
  }
}
