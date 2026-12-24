import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

// Chainable fake of the Supabase query builder that records every call.
const calls: [string, unknown[]][] = [];
let result: { data: unknown; error: unknown } = { data: [], error: null };
const builder: Record<string, unknown> = {};
for (const m of ["from", "select", "eq", "order", "limit", "or", "maybeSingle"]) {
  builder[m] = (...args: unknown[]) => {
    calls.push([m, args]);
    return builder;
  };
}
builder.then = (resolve: (v: unknown) => void) => resolve(result);
vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => ({
    from: (...a: unknown[]) => (builder.from as (...x: unknown[]) => unknown)(...a),
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn.test/${p}` } }) }) },
  }),
}));

const { listPublishedCourses, getPublishedCourse } = await import("./queries");
const { PAGE_SIZE, encodeCursor } = await import("../schema");

const course = (i: number) => ({
  id: `c0000000-0000-0000-0000-00000000000${i}`,
  slug: `course-${i}`,
  title: `Course ${i}`,
  summary: "",
  is_free: i % 2 === 0,
  thumbnail_path: i === 1 ? "c1/thumb.png" : null,
  published_at: `2026-12-${10 + i}T00:00:00+00:00`,
});

describe("listPublishedCourses", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("selects only needed columns of published courses, newest first, page+1 rows", async () => {
    result = { data: [course(1)], error: null };
    const page = await listPublishedCourses(null);
    expect(calls).toContainEqual(["from", ["courses"]]);
    const select = calls.find(([m]) => m === "select")![1][0] as string;
    expect(select).not.toContain("*");
    expect(calls).toContainEqual(["eq", ["status", "published"]]);
    expect(calls).toContainEqual(["order", ["published_at", { ascending: false }]]);
    expect(calls).toContainEqual(["order", ["id", { ascending: false }]]);
    expect(calls).toContainEqual(["limit", [PAGE_SIZE + 1]]);
    expect(calls.some(([m]) => m === "or")).toBe(false);
    expect(page.nextCursor).toBeNull();
    expect(page.courses[0].thumbnailUrl).toBe("https://cdn.test/c1/thumb.png");
  });

  it("applies the keyset filter for a cursor and returns the next cursor when more rows exist", async () => {
    const rows = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => course(i));
    result = { data: rows, error: null };
    const cursor = encodeCursor({ published_at: "2026-12-20T00:00:00+00:00", id: "c0000000-0000-0000-0000-000000000009" });
    const page = await listPublishedCourses(cursor);
    expect(calls).toContainEqual([
      "or",
      [
        'published_at.lt."2026-12-20T00:00:00+00:00",and(published_at.eq."2026-12-20T00:00:00+00:00",id.lt.c0000000-0000-0000-0000-000000000009)',
      ],
    ]);
    expect(page.courses).toHaveLength(PAGE_SIZE);
    expect(page.nextCursor).toBe(encodeCursor(rows[PAGE_SIZE - 1]));
  });

  it("throws when Supabase fails (so the error page shows instead of an empty catalog)", async () => {
    result = { data: null, error: { message: "down" } };
    await expect(listPublishedCourses(null)).rejects.toThrow();
  });
});

describe("getPublishedCourse", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("returns null for an unknown or draft slug", async () => {
    result = { data: null, error: null };
    expect(await getPublishedCourse("nope")).toBeNull();
    expect(calls).toContainEqual(["eq", ["status", "published"]]);
    expect(calls).toContainEqual(["eq", ["slug", "nope"]]);
  });

  it("returns null without querying for an invalid slug", async () => {
    expect(await getPublishedCourse("../etc")).toBeNull();
    expect(calls).toHaveLength(0);
  });
});
