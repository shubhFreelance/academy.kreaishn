import { beforeEach, describe, expect, it, vi } from "vitest";

// Records every DB write so we can prove students never reach one.
const writes: string[] = [];
let role: "admin" | "student" = "admin";
let nextResult: { data: unknown; error: unknown; count?: number } = { data: null, error: null };
let bookingCount = 0;

function query(table: string) {
  const q: Record<string, unknown> = {};
  const passthrough = ["select", "eq", "order", "limit", "single", "maybeSingle"];
  for (const m of passthrough) q[m] = () => q;
  for (const m of ["insert", "update", "upsert", "delete"]) {
    q[m] = (...args: unknown[]) => {
      writes.push(`${m}:${table}:${JSON.stringify(args[0] ?? null)}`);
      return q;
    };
  }
  q.then = (resolve: (v: unknown) => void) => {
    if (table === "profiles") return resolve({ data: { role }, error: null });
    if (table === "bookings") return resolve({ data: null, error: null, count: bookingCount });
    return resolve(nextResult);
  };
  return q;
}
const storageRemove = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: (t: string) => query(t),
    storage: { from: () => ({ remove: storageRemove }) },
  }),
}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`);
  },
}));

const actions = await import("./actions");
const COURSE = "c0000000-0000-4000-8000-000000000001";
const SESSION = "d0000000-0000-4000-8000-000000000001";
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

const courseForm = { title: "New course", slug: "new-course", summary: "s", description: "d", status: "draft" };

describe("admin actions", () => {
  beforeEach(() => {
    writes.length = 0;
    role = "admin";
    bookingCount = 0;
    nextResult = { data: { id: COURSE, slug: "new-course" }, error: null };
    vi.clearAllMocks();
  });

  it.each([
    ["saveCourse", () => actions.saveCourse(undefined, fd(courseForm))],
    ["deleteCourse", () => actions.deleteCourse(undefined, fd({ id: COURSE }))],
    ["saveLesson", () => actions.saveLesson(undefined, fd({ courseId: COURSE, title: "L", position: "0", body: "" }))],
    ["deleteLesson", () => actions.deleteLesson(undefined, fd({ id: COURSE, courseId: COURSE }))],
    ["saveSession", () => actions.saveSession(undefined, fd({ courseId: COURSE, title: "S", startsAt: "2027-01-05T19:00", endsAt: "2027-01-05T20:00", capacity: "5", price: "0" }))],
    ["deleteSession", () => actions.deleteSession(undefined, fd({ id: SESSION, courseId: COURSE }))],
    ["saveSessionLink", () => actions.saveSessionLink(undefined, fd({ sessionId: SESSION, courseId: COURSE, meetUrl: "https://meet.google.com/x" }))],
    ["setThumbnail", () => actions.setThumbnail({ courseId: COURSE, path: `${COURSE}/t.png` })],
    ["addMaterial", () => actions.addMaterial({ courseId: COURSE, title: "Slides", path: `${COURSE}/s.pdf` })],
    ["deleteMaterial", () => actions.deleteMaterial(undefined, fd({ id: COURSE, courseId: COURSE }))],
  ])("%s refuses students before any write", async (_name, run) => {
    role = "student";
    await expect(run()).rejects.toThrow("NOT_FOUND");
    expect(writes).toEqual([]);
  });

  it("creates a course, sets published_at when publishing, and refreshes the catalog cache", async () => {
    const res = await actions.saveCourse(undefined, fd({ ...courseForm, status: "published", isFree: "on" }));
    expect(res).toEqual({ status: "saved", id: COURSE });
    expect(writes[0]).toMatch(/^insert:courses:/);
    const row = JSON.parse(writes[0].split(":courses:")[1]);
    expect(row).toMatchObject({ slug: "new-course", is_free: true, status: "published" });
    expect(row.published_at).toEqual(expect.any(String));
    expect(updateTag).toHaveBeenCalledWith("courses");
    expect(updateTag).toHaveBeenCalledWith("course:new-course");
  });

  it("explains a duplicate slug", async () => {
    nextResult = { data: null, error: { code: "23505", message: "courses_slug_key" } };
    const res = await actions.saveCourse(undefined, fd(courseForm));
    expect(res).toEqual({ status: "error", message: "That slug or position is already taken." });
  });

  it("validates the slug format", async () => {
    const res = await actions.saveCourse(undefined, fd({ ...courseForm, slug: "Bad Slug" }));
    expect(res?.status).toBe("error");
    expect(writes).toEqual([]);
  });

  it("refuses to delete a course that has bookings", async () => {
    bookingCount = 3;
    const res = await actions.deleteCourse(undefined, fd({ id: COURSE }));
    expect(res?.status).toBe("error");
    expect(writes.some((w) => w.startsWith("delete:courses"))).toBe(false);
  });

  it("saves a session with IST times and rupees converted to paise", async () => {
    nextResult = { data: { id: SESSION }, error: null };
    await actions.saveSession(
      undefined,
      fd({ courseId: COURSE, title: "Live", startsAt: "2027-01-05T19:00", endsAt: "2027-01-05T21:00", capacity: "20", price: "999.50" }),
    );
    const row = JSON.parse(writes[0].split(":class_sessions:")[1]);
    expect(row).toMatchObject({ starts_at: "2027-01-05T13:30:00.000Z", ends_at: "2027-01-05T15:30:00.000Z", capacity: 20, price_paise: 99950 });
  });

  it("rejects a session that ends before it starts", async () => {
    const res = await actions.saveSession(
      undefined,
      fd({ courseId: COURSE, title: "Live", startsAt: "2027-01-05T19:00", endsAt: "2027-01-05T18:00", capacity: "20", price: "0" }),
    );
    expect(res?.status).toBe("error");
    expect(writes).toEqual([]);
  });

  it("refuses to delete a session with bookings", async () => {
    bookingCount = 1;
    const res = await actions.deleteSession(undefined, fd({ id: SESSION, courseId: COURSE }));
    expect(res?.status).toBe("error");
  });

  it("only accepts https meet links", async () => {
    const res = await actions.saveSessionLink(undefined, fd({ sessionId: SESSION, courseId: COURSE, meetUrl: "javascript:alert(1)" }));
    expect(res?.status).toBe("error");
    expect(writes).toEqual([]);
  });

  it("refuses storage paths outside the course folder", async () => {
    await expect(actions.addMaterial({ courseId: COURSE, title: "x", path: "other-course/x.pdf" })).resolves.toMatchObject({ status: "error" });
    await expect(actions.setThumbnail({ courseId: COURSE, path: `${COURSE}/../evil.png` })).resolves.toMatchObject({ status: "error" });
    expect(writes).toEqual([]);
  });
});
