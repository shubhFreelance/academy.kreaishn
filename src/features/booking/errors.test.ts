import { describe, expect, it } from "vitest";
import { bookingErrorMessage } from "./errors";

describe("bookingErrorMessage", () => {
  it.each([
    ["session_full", /full/i],
    ["session_not_bookable", /no longer open/i],
    ["already_booked", /already booked/i],
    ["not_authenticated", /sign in/i],
    ["forbidden", /not allowed/i],
    ["booking_not_cancellable", /can.t be cancelled/i],
    ["session_started", /already started/i],
  ])("maps %s", (code, re) => {
    expect(bookingErrorMessage(code)).toMatch(re);
  });

  it("finds the code inside a longer Postgres message", () => {
    expect(bookingErrorMessage("ERROR: session_full (P0001)")).toMatch(/full/i);
  });

  it("falls back to a generic message without leaking internals", () => {
    const msg = bookingErrorMessage('relation "bookings" does not exist');
    expect(msg).toBe("Something went wrong. Please try again.");
  });
});
