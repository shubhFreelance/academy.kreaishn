import { z } from "zod";

export const sessionIdSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
export const bookFormSchema = z.object({
  sessionId: sessionIdSchema,
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120),
});

export type BookingStatus = "pending" | "confirmed" | "cancelled" | "expired";

export type UpcomingSession = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  seatsBooked: number;
  pricePaise: number;
  myStatus: BookingStatus | null;
};

/** Integer paise -> "₹1,999" / "₹1,999.50" (Indian grouping). 0 -> "Free". */
export function formatINR(paise: number): string {
  if (paise === 0) return "Free";
  const rupees = Math.trunc(paise / 100);
  const rem = paise % 100;
  return `₹${rupees.toLocaleString("en-IN")}${rem ? `.${String(rem).padStart(2, "0")}` : ""}`;
}

const TZ = "Asia/Kolkata";
const day = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });

export function formatSessionTime(startsAt: string, endsAt: string): string {
  const s = new Date(startsAt);
  return `${day.format(s)} · ${time.format(s)} – ${time.format(new Date(endsAt))} IST`;
}

export function seatsLeft(s: { capacity: number; seatsBooked: number }): number {
  return Math.max(0, s.capacity - s.seatsBooked);
}

// Past bookings: keyset pagination on (created_at, id), newest first.
export const PAST_PAGE_SIZE = 12;
const bookingCursorSchema = z.object({ created_at: z.iso.datetime({ offset: true }), id: sessionIdSchema });
export type BookingCursor = z.infer<typeof bookingCursorSchema>;

export function encodeBookingCursor(c: BookingCursor): string {
  return Buffer.from(JSON.stringify({ created_at: c.created_at, id: c.id })).toString("base64url");
}

export function decodeBookingCursor(raw: string | null | undefined): BookingCursor | null {
  if (!raw) return null;
  try {
    const parsed = bookingCursorSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
