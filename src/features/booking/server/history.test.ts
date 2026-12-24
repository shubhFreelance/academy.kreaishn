import { describe, expect, it, vi } from "vitest";

const calls: [string, unknown[]][] = [];
let result: { data: unknown; error: unknown } = { data: [], error: null };
const b: Record<string, unknown> = {};
for (const m of ["select", "in", "gt", "lte", "or", "order", "limit"]) {
  b[m] = (...args: unknown[]) => {
    calls.push([m, args]);
    return b;
  };
}
b.then = (resolve: (v: unknown) => void) => resolve(result);
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: () => b }) }));

const { getMyPastBookings } = await import("./queries");
const { encodeBookingCursor, PAST_PAGE_SIZE } = await import("../schema");

const row = (i: number) => ({
  id: `b000000${i}-0000-4000-8000-000000000000`,
  status: "confirmed",
  created_at: `2026-12-0${i}T00:00:00+00:00`,
  class_sessions: { id: "s", title: `S${i}`, starts_at: "2026-12-01T10:00:00Z", ends_at: "2026-12-01T11:00:00Z", courses: { title: "C", slug: "c" } },
});

describe("getMyPastBookings", () => {
  it("returns started sessions newest first with keyset pagination", async () => {
    result = { data: Array.from({ length: PAST_PAGE_SIZE + 1 }, (_, i) => row(i)), error: null };
    const cursor = encodeBookingCursor({ created_at: "2026-12-09T00:00:00+00:00", id: "b0000009-0000-4000-8000-000000000000" });
    const page = await getMyPastBookings(cursor);
    expect(calls.find(([m]) => m === "lte")?.[1][0]).toBe("class_sessions.starts_at");
    expect(calls).toContainEqual(["order", ["created_at", { ascending: false }]]);
    expect(calls).toContainEqual(["order", ["id", { ascending: false }]]);
    expect(calls).toContainEqual(["limit", [PAST_PAGE_SIZE + 1]]);
    expect(calls.find(([m]) => m === "or")?.[1][0]).toContain("created_at.lt.");
    expect(page.bookings).toHaveLength(PAST_PAGE_SIZE);
    expect(page.nextCursor).not.toBeNull();
  });
});
