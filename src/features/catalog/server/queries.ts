import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import {
  CATALOG_TAG,
  PAGE_SIZE,
  courseTag,
  decodeCursor,
  encodeCursor,
  slugSchema,
  type CourseSummary,
} from "../schema";

const THUMBNAIL_BUCKET = "course-thumbnails";

function thumbnailUrl(client: ReturnType<typeof createPublicClient>, path: string | null) {
  return path ? client.storage.from(THUMBNAIL_BUCKET).getPublicUrl(path).data.publicUrl : null;
}

/** One page of published courses, newest first (keyset on published_at, id). */
export async function listPublishedCourses(
  cursor: string | null,
): Promise<{ courses: CourseSummary[]; nextCursor: string | null }> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const client = createPublicClient();
  let query = client
    .from("courses")
    .select("id, slug, title, summary, is_free, thumbnail_path, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);

  const after = decodeCursor(cursor);
  if (after) {
    const ts = `"${after.published_at}"`;
    query = query.or(`published_at.lt.${ts},and(published_at.eq.${ts},id.lt.${after.id})`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`listPublishedCourses: ${error.message}`);

  const rows = data ?? [];
  const page = rows.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  return {
    courses: page.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      isFree: r.is_free,
      thumbnailUrl: thumbnailUrl(client, r.thumbnail_path),
    })),
    nextCursor: rows.length > PAGE_SIZE && last?.published_at ? encodeCursor({ id: last.id, published_at: last.published_at }) : null,
  };
}

export type CourseDetail = CourseSummary & { description: string };

export async function getPublishedCourse(slug: string): Promise<CourseDetail | null> {
  "use cache";
  if (!slugSchema.safeParse(slug).success) return null;
  cacheTag(CATALOG_TAG, courseTag(slug));
  cacheLife("hours");

  const client = createPublicClient();
  const { data, error } = await client
    .from("courses")
    .select("id, slug, title, summary, description, is_free, thumbnail_path")
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`getPublishedCourse: ${error.message}`);
  if (!data) return null;

  return {
    id: data.id,
    slug: data.slug,
    title: data.title,
    summary: data.summary,
    description: data.description,
    isFree: data.is_free,
    thumbnailUrl: thumbnailUrl(client, data.thumbnail_path),
  };
}

/** Slugs to prerender at build time (so unknown/draft slugs 404 during prerender). */
export async function listPublishedSlugs(): Promise<string[]> {
  const { data, error } = await createPublicClient().from("courses").select("slug").eq("status", "published").limit(500);
  if (error) throw new Error(`listPublishedSlugs: ${error.message}`);
  return (data ?? []).map((r) => r.slug);
}
