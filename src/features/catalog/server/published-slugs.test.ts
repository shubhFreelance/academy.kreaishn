import { beforeEach, describe, expect, it, vi } from "vitest";

const listPublishedSlugs = vi.fn();
vi.mock("./queries", () => ({ listPublishedSlugs: () => listPublishedSlugs() }));

const { isPublishedSlug, _resetPublishedSlugs } = await import("./published-slugs");

describe("isPublishedSlug", () => {
  beforeEach(() => {
    _resetPublishedSlugs();
    listPublishedSlugs.mockReset();
    vi.useRealTimers();
  });

  it("answers from one query for the TTL window", async () => {
    listPublishedSlugs.mockResolvedValue(["ai-foundations"]);
    expect(await isPublishedSlug("ai-foundations")).toBe(true);
    expect(await isPublishedSlug("nope")).toBe(false);
    expect(listPublishedSlugs).toHaveBeenCalledTimes(1);
  });

  it("refreshes after the TTL", async () => {
    vi.useFakeTimers();
    listPublishedSlugs.mockResolvedValueOnce([]).mockResolvedValueOnce(["new-course"]);
    expect(await isPublishedSlug("new-course")).toBe(false);
    vi.advanceTimersByTime(61_000);
    expect(await isPublishedSlug("new-course")).toBe(true);
  });

  it("fails open (lets the page decide) when the lookup errors", async () => {
    listPublishedSlugs.mockRejectedValue(new Error("db down"));
    expect(await isPublishedSlug("anything")).toBe(true);
  });
});
