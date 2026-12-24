import { describe, expect, it } from "vitest";
import { emailSchema, safeNextPath } from "./schema";

describe("safeNextPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/courses/ai?x=1", "/courses/ai?x=1"],
    [null, "/dashboard"],
    ["", "/dashboard"],
    ["https://evil.com", "/dashboard"],
    ["//evil.com", "/dashboard"],
    ["/\\evil.com", "/dashboard"],
    ["dashboard", "/dashboard"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("emailSchema", () => {
  it("accepts and normalises a valid email", () => {
    expect(emailSchema.parse({ email: "  Ada@Example.com " }).email).toBe("ada@example.com");
  });
  it("rejects an invalid email", () => {
    expect(emailSchema.safeParse({ email: "nope" }).success).toBe(false);
  });
});
