import { createClient } from "@/lib/supabase/server";
import type { BookingStatus, UpcomingSession } from "../schema";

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

export type MyBooking = {
  id: string;
  status: BookingStatus;
  session: { title: string; startsAt: string; endsAt: string };
  course: { title: string; slug: string };
  meetUrl: string | null;
};

/** The signed-in user's upcoming confirmed/pending bookings, with the meet link (RLS: confirmed only). */
export async function getMyUpcomingBookings(): Promise<MyBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, status, class_sessions!inner(title, starts_at, ends_at, courses!inner(title, slug), session_links(meet_url))",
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
        session: { title: s.title, startsAt: s.starts_at, endsAt: s.ends_at },
        course: { title: s.courses.title, slug: s.courses.slug },
        meetUrl: s.session_links?.meet_url ?? null,
      };
    })
    .sort((x, y) => x.session.startsAt.localeCompare(y.session.startsAt));
}
