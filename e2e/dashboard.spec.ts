import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { signInNewUser } from "./helpers";

const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const FREE_COURSE_ID = "c0000000-0000-0000-0000-000000000001";
const PAID_SESSION = "d0000000-0000-0000-0000-000000000001";
let sessionId: string;
let sessionTitle: string;

test.beforeAll(async () => {
  // A private free session so this file never competes with booking.spec for the seeded seat.
  sessionTitle = `Dashboard test ${randomUUID().slice(0, 6)}`;
  const start = Date.now() + 5 * 86_400_000;
  const { data, error } = await admin()
    .from("class_sessions")
    .insert({
      course_id: FREE_COURSE_ID,
      title: sessionTitle,
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(start + 3_600_000).toISOString(),
      capacity: 3,
      price_paise: 0,
    })
    .select("id")
    .single();
  if (error) throw error;
  sessionId = data.id;
});

test.afterAll(async () => {
  await admin().from("class_sessions").delete().eq("id", sessionId);
});

test("cancel a confirmed booking from the dashboard frees the seat", async ({ page }) => {
  await signInNewUser(page, "cancel");
  await page.goto("/courses/ai-foundations");
  const card = page.getByRole("listitem").filter({ hasText: sessionTitle });
  await expect(card.getByText("3 seats left")).toBeVisible();
  await card.getByRole("button", { name: /book free seat/i }).click();
  await expect(card.getByText(/you.re booked/i)).toBeVisible();

  await page.goto("/dashboard");
  const booking = page.getByRole("listitem").filter({ hasText: sessionTitle });
  await booking.getByRole("button", { name: /cancel booking/i }).click();
  await booking.getByRole("button", { name: /yes, cancel/i }).click();
  await expect(page.getByRole("listitem").filter({ hasText: sessionTitle })).toHaveCount(0);

  await page.goto("/courses/ai-foundations");
  await expect(page.getByRole("listitem").filter({ hasText: sessionTitle }).getByText("3 seats left")).toBeVisible();
});

test("a pending paid booking shows time left, complete payment, and can be cancelled", async ({ page }) => {
  const email = await signInNewUser(page, "pending");
  const db = admin();
  const { data: profile } = await db.from("profiles").select("id").eq("email", email).single();
  const { data: s } = await db.from("class_sessions").select("seats_booked").eq("id", PAID_SESSION).single();
  await db.from("class_sessions").update({ seats_booked: s!.seats_booked + 1 }).eq("id", PAID_SESSION);
  await db.from("bookings").insert({
    session_id: PAID_SESSION,
    user_id: profile!.id,
    status: "pending",
    amount_paise: 99900,
    razorpay_order_id: `order_${randomUUID().slice(0, 14)}`,
    hold_expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  });

  await page.goto("/dashboard");
  const booking = page.getByRole("listitem").filter({ hasText: "Session 1: Design your agent" });
  await expect(booking.getByRole("timer")).toHaveText(/\d+:\d{2} left to pay/);
  await expect(booking.getByRole("button", { name: /complete payment/i })).toBeVisible();

  await booking.getByRole("button", { name: /cancel booking/i }).click();
  await booking.getByRole("button", { name: /yes, cancel/i }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Session 1: Design your agent" })).toHaveCount(0);
});
