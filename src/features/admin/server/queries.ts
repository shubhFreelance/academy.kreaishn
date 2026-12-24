import "server-only";
import { decodeBookingCursor, encodeBookingCursor } from "@/features/booking/schema";
import { requireAdmin } from "./guard";

const PAGE = 24;
// shortcut: lessons/sessions/materials per course are capped at 100 rows (no pager); add one if a course outgrows it.
const CHILD_LIMIT = 100;

function keyset(cursor: string | null) {
  const c = decodeBookingCursor(cursor);
  if (!c) return null;
  const ts = `"${c.created_at}"`;
  return `created_at.lt.${ts},and(created_at.eq.${ts},id.lt.${c.id})`;
}

export async function listAdminCourses(cursor: string | null) {
  const { supabase } = await requireAdmin();
  let q = supabase
    .from("courses")
    .select("id, slug, title, status, is_free, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE + 1);
  const filter = keyset(cursor);
  if (filter) q = q.or(filter);
  const { data, error } = await q;
  if (error) throw new Error(`listAdminCourses: ${error.message}`);
  const rows = data ?? [];
  const page = rows.slice(0, PAGE);
  const last = page.at(-1);
  return { courses: page, nextCursor: rows.length > PAGE && last ? encodeBookingCursor(last) : null };
}

export async function getAdminCourse(id: string) {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("courses")
    .select(
      `id, slug, title, summary, description, is_free, status, thumbnail_path,
       lessons(id, title, position, body, video_url, duration_seconds, is_preview),
       class_sessions(id, title, starts_at, ends_at, capacity, seats_booked, price_paise, status, session_links(meet_url)),
       course_materials(id, title, file_path, created_at)`,
    )
    .eq("id", id)
    .order("position", { referencedTable: "lessons", ascending: true })
    .order("starts_at", { referencedTable: "class_sessions", ascending: true })
    .order("created_at", { referencedTable: "course_materials", ascending: true })
    .limit(CHILD_LIMIT, { referencedTable: "lessons" })
    .limit(CHILD_LIMIT, { referencedTable: "class_sessions" })
    .limit(CHILD_LIMIT, { referencedTable: "course_materials" })
    .maybeSingle();
  if (error) throw new Error(`getAdminCourse: ${error.message}`);
  if (!data) return null;
  const thumbnailUrl = data.thumbnail_path
    ? supabase.storage.from("course-thumbnails").getPublicUrl(data.thumbnail_path).data.publicUrl
    : null;
  return { ...data, thumbnailUrl };
}

export async function getSessionBookings(sessionId: string, cursor: string | null) {
  const { supabase } = await requireAdmin();
  const { data: session, error: sErr } = await supabase
    .from("class_sessions")
    .select("id, title, starts_at, ends_at, capacity, seats_booked, price_paise, courses!inner(id, title)")
    .eq("id", sessionId)
    .maybeSingle();
  if (sErr) throw new Error(`getSessionBookings: ${sErr.message}`);
  if (!session) return null;

  let q = supabase
    .from("bookings")
    .select("id, status, amount_paise, created_at, confirmed_at, profiles!inner(email, full_name)")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE + 1);
  const filter = keyset(cursor);
  if (filter) q = q.or(filter);
  const { data, error } = await q;
  if (error) throw new Error(`getSessionBookings: ${error.message}`);
  const rows = data ?? [];
  const page = rows.slice(0, PAGE);
  const last = page.at(-1);
  return { session, bookings: page, nextCursor: rows.length > PAGE && last ? encodeBookingCursor(last) : null };
}
