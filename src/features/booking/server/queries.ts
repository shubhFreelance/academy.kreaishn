import { createClient } from "@/lib/supabase/server";
import {
  PAST_PAGE_SIZE,
  decodeBookingCursor,
  encodeBookingCursor,
  type BookingStatus,
  type UpcomingSession,
} from "../schema";

const MAX_SESSIONS = 24;

/** Upcoming sessions for a course plus the viewer's booking status for each (2 queries, no N+1). */
export async function getUpcomingSessions(courseId: string): Promise<UpcomingSession[]> {
  const supabase = await createClient();
  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, title, starts_at, ends_at, capacity, seats_booked, price_paise")
      .eq("course_id", courseId)
      .eq("status", "scheduled")
      .gt("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(MAX_SESSIONS),
    supabase.auth.getUser(),
  ]);
  if (error) throw new Error(`getUpcomingSessions: ${error.message}`);
  const sessions = data ?? [];

  const mine = new Map<string, BookingStatus>();
  if (auth.user && sessions.length) {
    const { data: bookings, error: bErr } = await supabase
      .from("bookings")
      .select("session_id, status")
      .in(
        "session_id",
        sessions.map((s) => s.id),
      )
      .in("status", ["pending", "confirmed"]);
    if (bErr) throw new Error(`getUpcomingSessions bookings: ${bErr.message}`);
    for (const b of bookings ?? []) mine.set(b.session_id, b.status as BookingStatus);
  }

  return sessions.map((s) => ({
    id: s.id,
    title: s.title,
    startsAt: s.starts_at,
    endsAt: s.ends_at,
    capacity: s.capacity,
    seatsBooked: s.seats_booked,
    pricePaise: s.price_paise,
    myStatus: mine.get(s.id) ?? null,
  }));
}

type SessionRef = { id: string; title: string; startsAt: string; endsAt: string };
type CourseRef = { title: string; slug: string };

export type MyBooking = {
  id: string;
  status: BookingStatus;
  amountPaise: number;
  holdExpiresAt: string | null;
  session: SessionRef;
  course: CourseRef;
  meetUrl: string | null;
};

/** The signed-in user's upcoming confirmed/pending bookings, with the meet link (RLS: confirmed only). */
export async function getMyUpcomingBookings(): Promise<MyBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, status, amount_paise, hold_expires_at, class_sessions!inner(id, title, starts_at, ends_at, courses!inner(title, slug), session_links(meet_url))",
    )
    .in("status", ["pending", "confirmed"])
    .gt("class_sessions.starts_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(MAX_SESSIONS);
  if (error) throw new Error(`getMyUpcomingBookings: ${error.message}`);

  return (data ?? [])
    .map((b) => {
      const s = b.class_sessions;
      return {
        id: b.id,
        status: b.status as BookingStatus,
        amountPaise: b.amount_paise,
        holdExpiresAt: b.hold_expires_at,
        session: { id: s.id, title: s.title, startsAt: s.starts_at, endsAt: s.ends_at },
        course: { title: s.courses.title, slug: s.courses.slug },
        meetUrl: s.session_links?.meet_url ?? null,
      };
    })
    .sort((x, y) => x.session.startsAt.localeCompare(y.session.startsAt));
}

export type PastBooking = { id: string; status: BookingStatus; session: SessionRef; course: CourseRef };

/** Bookings for sessions that have started, newest booking first (keyset on created_at, id). */
export async function getMyPastBookings(
  cursor: string | null,
): Promise<{ bookings: PastBooking[]; nextCursor: string | null }> {
  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select("id, status, created_at, class_sessions!inner(id, title, starts_at, ends_at, courses!inner(title, slug))")
    .lte("class_sessions.starts_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAST_PAGE_SIZE + 1);

  const before = decodeBookingCursor(cursor);
  if (before) {
    const ts = `"${before.created_at}"`;
    query = query.or(`created_at.lt.${ts},and(created_at.eq.${ts},id.lt.${before.id})`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`getMyPastBookings: ${error.message}`);
  const rows = data ?? [];
  const page = rows.slice(0, PAST_PAGE_SIZE);
  const last = page.at(-1);
  return {
    bookings: page.map((b) => ({
      id: b.id,
      status: b.status as BookingStatus,
      session: { id: b.class_sessions.id, title: b.class_sessions.title, startsAt: b.class_sessions.starts_at, endsAt: b.class_sessions.ends_at },
      course: { title: b.class_sessions.courses.title, slug: b.class_sessions.courses.slug },
    })),
    nextCursor: rows.length > PAST_PAGE_SIZE && last ? encodeBookingCursor({ created_at: last.created_at, id: last.id }) : null,
  };
}
