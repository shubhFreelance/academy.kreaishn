import "server-only";

export type AlertKind = "amount_mismatch" | "refund_required" | "not_found" | "cancelled_paid";

/** Payment problems an admin must act on (e.g. refund in the Razorpay dashboard). */
export async function alertAdmin(kind: AlertKind, details: Record<string, unknown>) {
  // shortcut: logs only; feature 10 adds the Resend email to the admin.
  console.error(`[payments] ${kind}`, JSON.stringify(details));
}
