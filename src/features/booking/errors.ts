// The ONE place RPC error codes become user-facing text.
const MESSAGES: Record<string, string> = {
  session_full: "Session full. Every seat has been taken.",
  session_not_bookable: "This session is no longer open for booking.",
  already_booked: "You've already booked this session.",
  not_authenticated: "Please sign in to book a session.",
  forbidden: "You're not allowed to do that.",
  booking_not_cancellable: "This booking can't be cancelled.",
  session_started: "This session has already started.",
  payments_unavailable: "Payments aren't available right now. Please try again later.",
};

export const GENERIC_ERROR = "Something went wrong. Please try again.";

export function bookingErrorMessage(raw: string | null | undefined): string {
  if (!raw) return GENERIC_ERROR;
  const code = Object.keys(MESSAGES).find((c) => raw.includes(c));
  return code ? MESSAGES[code] : GENERIC_ERROR;
}
