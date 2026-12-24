import { createClient } from "@/lib/supabase/server";
import { lessonIdSchema, type LessonDetail, type LessonListItem } from "../schema";

// Runs as the signed-in user (or anon): RLS alone decides which lessons come back.
export async function getCourseLessons(courseId: string): Promise<{ lessons: LessonListItem[]; lockedCount: number }> {
  const supabase = await createClient();
  const [{ data, error }, { data: total, error: countError }] = await Promise.all([
    supabase
      .from("lessons")
      .select("id, title, position, is_preview, duration_seconds")
      .eq("course_id", courseId)
      .order("position", { ascending: true }),
    supabase.rpc("course_lesson_count", { p_course_id: courseId }),
  ]);
  if (error) throw new Error(`getCourseLessons: ${error.message}`);
  if (countError) throw new Error(`course_lesson_count: ${countError.message}`);

  const lessons = (data ?? []).map((l) => ({
    id: l.id,
    title: l.title,
    position: l.position,
    isPreview: l.is_preview,
    durationSeconds: l.duration_seconds,
  }));
  return { lessons, lockedCount: Math.max(0, (total ?? 0) - lessons.length) };
}

export async function getLesson(courseId: string, lessonId: string): Promise<LessonDetail | null> {
  if (!lessonIdSchema.safeParse(lessonId).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lessons")
    .select("id, title, body, video_url, duration_seconds")
    .eq("course_id", courseId)
    .eq("id", lessonId)
    .maybeSingle();
  if (error) throw new Error(`getLesson: ${error.message}`);
  return data
    ? { id: data.id, title: data.title, body: data.body, videoUrl: data.video_url, durationSeconds: data.duration_seconds }
    : null;
}
