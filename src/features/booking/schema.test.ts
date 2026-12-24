import { describe, expect, it } from "vitest";
import { formatINR, formatSessionTime, seatsLeft } from "./schema";

describe("formatINR", () => {
  it.each([
    [0, "Free"],
    [99900, "₹999"],
    [199950, "₹1,999.50"],
    [10000000, "₹1,00,000"],
  ])("%i paise -> %s", (paise, out) => {
    expect(formatINR(paise)).toBe(out);
  });
});

describe("formatSessionTime", () => {
  it("formats in IST", () => {
    expect(formatSessionTime("2026-12-31T13:30:00Z", "2026-12-31T15:00:00Z")).toBe("Thu, 31 Dec · 7:00 pm – 8:30 pm IST");
  });
});

describe("seatsLeft", () => {
  it("never goes negative", () => {
    expect(seatsLeft({ capacity: 5, seatsBooked: 2 })).toBe(3);
    expect(seatsLeft({ capacity: 1, seatsBooked: 1 })).toBe(0);
  });
});
