import { z } from "zod";

export const PAGE_SIZE = 12;

/** Cache tags. Admin edits call revalidateTag(CATALOG_TAG, "max") / revalidateTag(courseTag(slug), "max"). */
export const CATALOG_TAG = "courses";
export const courseTag = (slug: string) => `course:${slug}`;

export const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120);

const cursorSchema = z.object({
  published_at: z.iso.datetime({ offset: true }),
  id: z.uuid({ version: undefined }).or(z.string().regex(/^[0-9a-f-]{36}$/)),
});
export type Cursor = z.infer<typeof cursorSchema>;

export function encodeCursor(row: Cursor): string {
  return Buffer.from(JSON.stringify({ published_at: row.published_at, id: row.id })).toString("base64url");
}

export function decodeCursor(raw: string | null | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export type CourseSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  isFree: boolean;
  thumbnailUrl: string | null;
};
