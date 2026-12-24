"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bookingErrorMessage, GENERIC_ERROR } from "../errors";
import { bookFormSchema, sessionIdSchema } from "../schema";
import { alertAdmin } from "@/features/payments/server/alerts";

export type BookState = { status: "booked" } | { status: "error"; message: string } | undefined;

/** Free sessions only: seats are taken exclusively by the book_session RPC. */
export async function bookFreeSession(_prev: BookState, formData: FormData): Promise<BookState> {
  const parsed = bookFormSchema.safeParse({ sessionId: formData.get("sessionId"), slug: formData.get("slug") });
  if (!parsed.success) return { status: "error", message: GENERIC_ERROR };
  const { sessionId, slug } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/courses/${slug}`)}`);

  const { data: session } = await supabase.from("class_sessions").select("price_paise").eq("id", sessionId).maybeSingle();
  if (!session) return { status: "error", message: bookingErrorMessage("session_not_bookable") };
  if (session.price_paise > 0) return { status: "error", message: "This is a paid session. Use the payment button to book." };

  const { error } = await supabase.rpc("book_session", { p_session_id: sessionId });
  refresh(); // seat counts changed (or someone else took the last seat): rerender the list
  if (error) return { status: "error", message: bookingErrorMessage(error.message) };
  return { status: "booked" };
}

export type CancelState = { status: "cancelled" } | { status: "error"; message: string } | undefined;

/** Cancels only through the cancel_booking RPC (it checks ownership, status and start time). */
export async function cancelBooking(_prev: CancelState, formData: FormData): Promise<CancelState> {
  const parsed = sessionIdSchema.safeParse(formData.get("bookingId"));
  if (!parsed.success) return { status: "error", message: GENERIC_ERROR };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/dashboard")}`);

  const { data, error } = await supabase.rpc("cancel_booking", { p_booking_id: parsed.data });
  refresh();
  if (error) return { status: "error", message: bookingErrorMessage(error.message) };

  if (data.razorpay_payment_id && data.amount_paise > 0) {
    // Paid and confirmed: the refund is manual in the Razorpay dashboard.
    await alertAdmin("cancelled_paid", { bookingId: data.id, paymentId: data.razorpay_payment_id, amountPaise: data.amount_paise });
  }
  return { status: "cancelled" };
}
