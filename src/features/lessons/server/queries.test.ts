import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: [string, unknown[]][] = [];
let results: { data: unknown; error: unknown }[] = [];
function builder() {
  const b: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "order", "maybeSingle"]) {
    b[m] = (...args: unknown[]) => {
      calls.push([m, args]);
      return b;
    };
  }
  b.then = (resolve: (v: unknown) => void) => resolve(results.shift());
  return b;
}
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: (t: string) => (builder().from as (t: string) => unknown)(t), rpc }),
}));

const { getCourseLessons, getLesson } = await import("./queries");

describe("lesson queries (RLS decides visibility)", () => {
  beforeEach(() => {
    calls.length = 0;
    rpc.mockReset();
  });

  it("lists visible lessons by position and counts the locked ones", async () => {
    results = [{ data: [{ id: "l1", title: "A", position: 0, is_preview: true, duration_seconds: 60 }], error: null }];
    rpc.mockResolvedValue({ data: 3, error: null });
    const out = await getCourseLessons("c1");
    expect(calls).toContainEqual(["from", ["lessons"]]);
    expect(calls).toContainEqual(["eq", ["course_id", "c1"]]);
    expect(calls).toContainEqual(["order", ["position", { ascending: true }]]);
    const select = calls.find(([m]) => m === "select")![1][0] as string;
    expect(select).not.toMatch(/\*|body|video_url/);
    expect(rpc).toHaveBeenCalledWith("course_lesson_count", { p_course_id: "c1" });
    expect(out).toEqual({
      lessons: [{ id: "l1", title: "A", position: 0, isPreview: true, durationSeconds: 60 }],
      lockedCount: 2,
    });
  });

  it("returns null for a lesson RLS hides", async () => {
    results = [{ data: null, error: null }];
    const id = "99999999-9999-4999-8999-999999999999";
    expect(await getLesson("c1", id)).toBeNull();
    expect(calls).toContainEqual(["eq", ["course_id", "c1"]]);
    expect(calls).toContainEqual(["eq", ["id", id]]);
  });

  it("returns null without querying for a malformed lesson id", async () => {
    expect(await getLesson("c1", "not-a-uuid")).toBeNull();
    expect(calls).toHaveLength(0);
  });
});
