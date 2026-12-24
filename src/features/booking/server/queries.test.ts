import { describe, expect, it, vi } from "vitest";

const calls: [string, string, unknown[]][] = [];
const results: Record<string, { data: unknown; error: unknown }> = {};
function table(name: string) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gt", "in", "order", "limit"]) {
    b[m] = (...args: unknown[]) => {
      calls.push([name, m, args]);
      return b;
    };
  }
  b.then = (resolve: (v: unknown) => void) => resolve(results[name]);
  return b;
}
const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser }, from: (t: string) => table(t) }),
}));

const { getUpcomingSessions } = await import("./queries");

describe("getUpcomingSessions", () => {
  it("loads sessions and the user's bookings for them in one in() query", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    results.class_sessions = {
      data: [
        { id: "s1", title: "A", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z", capacity: 1, seats_booked: 1, price_paise: 0 },
        { id: "s2", title: "B", starts_at: "2027-01-02T10:00:00Z", ends_at: "2027-01-02T11:00:00Z", capacity: 5, seats_booked: 0, price_paise: 0 },
      ],
      error: null,
    };
    results.bookings = { data: [{ session_id: "s1", status: "confirmed" }], error: null };

    const sessions = await getUpcomingSessions("c1");
    expect(calls).toContainEqual(["class_sessions", "eq", ["course_id", "c1"]]);
    expect(calls).toContainEqual(["class_sessions", "eq", ["status", "scheduled"]]);
    expect(calls.filter(([t]) => t === "bookings").find(([, m]) => m === "in")?.[2]).toEqual(["session_id", ["s1", "s2"]]);
    expect(calls.filter(([t, m]) => t === "bookings" && m === "select")).toHaveLength(1);
    expect(sessions.map((s) => [s.id, s.myStatus])).toEqual([
      ["s1", "confirmed"],
      ["s2", null],
    ]);
  });

  it("skips the bookings lookup for anonymous visitors", async () => {
    calls.length = 0;
    getUser.mockResolvedValue({ data: { user: null } });
    await getUpcomingSessions("c1");
    expect(calls.some(([t]) => t === "bookings")).toBe(false);
  });
});
