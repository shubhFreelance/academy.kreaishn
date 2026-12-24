import { expect, test } from "@playwright/test";
import { signInNewUser } from "./helpers";

const COURSE = "/courses/ai-foundations";
const SESSION = /Free live Q&A/;

test("book the last free seat, see the meet link, and a second user gets Session full", async ({ browser }) => {
  // User A books the only seat.
  const a = await browser.newPage();
  await signInNewUser(a, "booker");
  await a.goto(COURSE);
  const sessionA = a.getByRole("listitem").filter({ hasText: SESSION });
  await expect(sessionA.getByText("1 seat left")).toBeVisible();
  await sessionA.getByRole("button", { name: /book free seat/i }).click();
  await expect(sessionA.getByText(/you.re booked/i)).toBeVisible();

  // Dashboard shows the booking and the meet link (readable only by confirmed attendees).
  await a.goto("/dashboard");
  const booking = a.getByRole("listitem").filter({ hasText: SESSION });
  await expect(booking).toBeVisible();
  await expect(booking.getByRole("link", { name: /join/i })).toHaveAttribute("href", "https://meet.google.com/uvw-xyza-bcd");

  // User B is too late.
  const ctxB = await browser.newContext();
  const b = await ctxB.newPage();
  await signInNewUser(b, "late");
  await b.goto(COURSE);
  const sessionB = b.getByRole("listitem").filter({ hasText: SESSION });
  await expect(sessionB.getByText("Session full")).toBeVisible();
  await expect(sessionB.getByRole("button", { name: /book/i })).toHaveCount(0);
  await ctxB.close();
});
