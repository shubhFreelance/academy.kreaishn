import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, slugSchema } from "./schema";

describe("catalog cursor", () => {
  const row = { published_at: "2026-12-20T10:00:00+00:00", id: "c0000000-0000-0000-0000-000000000001" };

  it("round-trips a keyset position", () => {
    expect(decodeCursor(encodeCursor(row))).toEqual(row);
  });

  it.each([null, undefined, "", "garbage", "bm90LWpzb24", Buffer.from('{"published_at":"x","id":"y"}').toString("base64url")])(
    "rejects an invalid cursor %s",
    (c) => {
      expect(decodeCursor(c)).toBeNull();
    },
  );
});

describe("slugSchema", () => {
  it("accepts kebab-case slugs and rejects anything else", () => {
    expect(slugSchema.safeParse("ai-foundations").success).toBe(true);
    expect(slugSchema.safeParse("AI Foundations").success).toBe(false);
    expect(slugSchema.safeParse("../etc").success).toBe(false);
  });
});
