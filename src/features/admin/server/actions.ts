"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CATALOG_TAG, courseTag } from "@/features/catalog/schema";
import { invalidatePublishedSlugs } from "@/features/catalog/server/published-slugs";
import { parseVideo } from "@/features/lessons/schema";
import { adminDbError } from "../errors";
import {
  courseFormSchema,
  istInputToIso,
  lessonFormSchema,
  rupeesToPaise,
  sessionFormSchema,
  uuid,
  type AdminFormState,
} from "../schema";
import { requireAdmin } from "./guard";

// Every action: requireAdmin() FIRST (404s non-admins before any read or write), then Zod, then the write.
// RLS (is_admin policies) is the last line of defence.

const fail = (message: string): AdminFormState => ({ status: "error", message });
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";
const fields = (fd: FormData) => Object.fromEntries(fd.entries());

function refreshCourse(...slugs: (string | null | undefined)[]) {
  invalidatePublishedSlugs();
  updateTag(CATALOG_TAG);
  for (const s of new Set(slugs)) if (s) updateTag(courseTag(s));
}

async function courseHasBookings(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], column: "class_sessions.course_id" | "session_id", id: string) {
  const { count } = await supabase
    .from("bookings")
    .select("id, class_sessions!inner(course_id)", { count: "exact", head: true })
    .eq(column, id);
  return (count ?? 0) > 0;
}

// ---------------------------------------------------------------------------- courses

export async function saveCourse(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const parsed = courseFormSchema.safeParse(fields(formData));
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const c = parsed.data;

  const row = {
    title: c.title,
    slug: c.slug,
    summary: c.summary,
    description: c.description,
    is_free: c.isFree,
    status: c.status,
  };

  let oldSlug: string | null = null;
  let result;
  if (c.id) {
    const { data: existing } = await supabase.from("courses").select("slug, published_at").eq("id", c.id).maybeSingle();
    oldSlug = existing?.slug ?? null;
    const published_at = c.status === "published" && !existing?.published_at ? new Date().toISOString() : undefined;
    result = await supabase
      .from("courses")
      .update({ ...row, ...(published_at ? { published_at } : {}) })
      .eq("id", c.id)
      .select("id, slug")
      .single();
  } else {
    result = await supabase
      .from("courses")
      .insert({ ...row, published_at: c.status === "published" ? new Date().toISOString() : null })
      .select("id, slug")
      .single();
  }
  if (result.error || !result.data) return fail(adminDbError(result.error));

  refreshCourse(result.data.slug, oldSlug);
  return { status: "saved", id: result.data.id };
}

export async function deleteCourse(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return fail("Invalid course.");

  if (await courseHasBookings(supabase, "class_sessions.course_id", id.data)) {
    return fail("This course has bookings, so it can't be deleted. Set it to Draft to hide it instead.");
  }
  const { data: course } = await supabase.from("courses").select("slug").eq("id", id.data).maybeSingle();
  const { error } = await supabase.from("courses").delete().eq("id", id.data);
  if (error) return fail(adminDbError(error));

  // Remove the course's files from both buckets.
  for (const bucket of ["course-thumbnails", "course-materials"]) {
    const { data: files } = await supabase.storage.from(bucket).list(id.data);
    if (files?.length) await supabase.storage.from(bucket).remove(files.map((f) => `${id.data}/${f.name}`));
  }
  refreshCourse(course?.slug);
  redirect("/admin");
}

// ---------------------------------------------------------------------------- lessons

export async function saveLesson(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const parsed = lessonFormSchema.safeParse(fields(formData));
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const l = parsed.data;
  if (l.videoUrl && !parseVideo(l.videoUrl)) return fail("Video must be a YouTube, Vimeo or Loom link, or an https .mp4/.webm file.");

  const row = {
    course_id: l.courseId,
    title: l.title,
    position: l.position,
    body: l.body,
    video_url: l.videoUrl,
    duration_seconds: l.durationMinutes == null ? null : l.durationMinutes * 60,
    is_preview: l.isPreview,
  };
  const { error } = l.id
    ? await supabase.from("lessons").update(row).eq("id", l.id)
    : await supabase.from("lessons").insert(row);
  if (error) return fail(adminDbError(error));
  refresh();
  return { status: "saved", message: "Lesson saved." };
}

export async function deleteLesson(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return fail("Invalid lesson.");
  const { error } = await supabase.from("lessons").delete().eq("id", id.data);
  if (error) return fail(adminDbError(error));
  refresh();
  return { status: "saved", message: "Lesson deleted." };
}

// ---------------------------------------------------------------------------- sessions

export async function saveSession(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const parsed = sessionFormSchema.safeParse(fields(formData));
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const s = parsed.data;

  const starts = istInputToIso(s.startsAt);
  const ends = istInputToIso(s.endsAt);
  if (!starts || !ends) return fail("Enter valid start and end times.");
  if (ends <= starts) return fail("The session must end after it starts.");
  const pricePaise = rupeesToPaise(s.price);
  if (pricePaise == null) return fail("Price must be a rupee amount like 999 or 999.50.");

  // seats_booked is never written here: only the booking RPCs change it.
  const row = {
    course_id: s.courseId,
    title: s.title,
    starts_at: starts,
    ends_at: ends,
    capacity: s.capacity,
    price_paise: pricePaise,
    status: s.status,
  };
  const { error } = s.id
    ? await supabase.from("class_sessions").update(row).eq("id", s.id)
    : await supabase.from("class_sessions").insert(row);
  if (error) return fail(adminDbError(error));
  refresh();
  return { status: "saved", message: "Session saved." };
}

export async function deleteSession(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return fail("Invalid session.");
  if (await courseHasBookings(supabase, "session_id", id.data)) {
    return fail("This session has bookings. Set its status to Cancelled instead of deleting it.");
  }
  const { error } = await supabase.from("class_sessions").delete().eq("id", id.data);
  if (error) return fail(adminDbError(error));
  refresh();
  return { status: "saved", message: "Session deleted." };
}

export async function saveSessionLink(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const sessionId = uuid.safeParse(formData.get("sessionId"));
  if (!sessionId.success) return fail("Invalid session.");
  const raw = String(formData.get("meetUrl") ?? "").trim();

  if (!raw) {
    const { error } = await supabase.from("session_links").delete().eq("session_id", sessionId.data);
    if (error) return fail(adminDbError(error));
    refresh();
    return { status: "saved", message: "Link removed." };
  }
  const url = z.string().url().startsWith("https://").safeParse(raw);
  if (!url.success) return fail("The meet link must start with https://");
  const { error } = await supabase
    .from("session_links")
    .upsert({ session_id: sessionId.data, meet_url: url.data }, { onConflict: "session_id" });
  if (error) return fail(adminDbError(error));
  refresh();
  return { status: "saved", message: "Link saved." };
}

// ---------------------------------------------------------------------------- files

/** Files are uploaded from the browser under `<course_id>/`; these record them after checking the path. */
function safePath(courseId: string, path: string) {
  return new RegExp(`^${courseId}/[A-Za-z0-9._-]+$`).test(path) && !path.includes("..");
}

export async function setThumbnail(input: { courseId: string; path: string }): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const courseId = uuid.safeParse(input.courseId);
  if (!courseId.success || !safePath(courseId.data, input.path)) return fail("Invalid file path.");

  const { data: before } = await supabase.from("courses").select("slug, thumbnail_path").eq("id", courseId.data).maybeSingle();
  const { error } = await supabase.from("courses").update({ thumbnail_path: input.path }).eq("id", courseId.data);
  if (error) return fail(adminDbError(error));
  if (before?.thumbnail_path && before.thumbnail_path !== input.path) {
    await supabase.storage.from("course-thumbnails").remove([before.thumbnail_path]);
  }
  refreshCourse(before?.slug);
  return { status: "saved", message: "Thumbnail updated." };
}

export async function addMaterial(input: { courseId: string; title: string; path: string }): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ courseId: uuid, title: z.string().trim().min(1).max(200) }).safeParse(input);
  if (!parsed.success || !safePath(parsed.data.courseId, input.path)) return fail("Invalid material.");
  const { error } = await supabase
    .from("course_materials")
    .insert({ course_id: parsed.data.courseId, title: parsed.data.title, file_path: input.path });
  if (error) return fail(adminDbError(error));
  refresh();
  return { status: "saved", message: "Material added." };
}

export async function deleteMaterial(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return fail("Invalid material.");
  const { data: m } = await supabase.from("course_materials").select("file_path").eq("id", id.data).maybeSingle();
  const { error } = await supabase.from("course_materials").delete().eq("id", id.data);
  if (error) return fail(adminDbError(error));
  if (m?.file_path) await supabase.storage.from("course-materials").remove([m.file_path]);
  refresh();
  return { status: "saved", message: "Material deleted." };
}
