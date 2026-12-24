import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { signInNewUser } from "./helpers";

const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const SEED_COURSE = "c0000000-0000-0000-0000-000000000002";
const SEED_SESSION = "d0000000-0000-0000-0000-000000000001";
// 1x1 transparent PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("students are sent away from every admin route", async ({ page }) => {
  await signInNewUser(page, "student");
  for (const path of ["/admin", `/admin/courses/${SEED_COURSE}`, `/admin/sessions/${SEED_SESSION}`, `/admin/sessions/${SEED_SESSION}/bookings.csv`]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/dashboard$/);
  }
  await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
});

test("admin creates and publishes a course with a lesson, session, link and thumbnail, then exports bookings", async ({ page }) => {
  const slug = `e2e-${randomUUID().slice(0, 8)}`;
  const title = `E2E Course ${slug.slice(4)}`;
  const email = await signInNewUser(page, "admin");
  const db = admin();
  await db.from("profiles").update({ role: "admin" }).eq("email", email);

  try {
    await page.goto("/admin");
    await page.getByRole("link", { name: "Admin" }).first().waitFor();
    const create = page.getByRole("form", { name: "New course" });
    await create.getByLabel("Title").fill(title);
    await create.getByLabel("Slug").fill(slug);
    await create.getByLabel("Summary").fill("Made by the e2e test.");
    await create.getByRole("button", { name: /create course/i }).click();
    await expect(page).toHaveURL(/\/admin\/courses\/[0-9a-f-]{36}$/);

    const details = page.getByRole("form", { name: "Course details" });
    await details.getByLabel("Status").selectOption("published");
    await details.getByLabel(/free course/i).check();
    await details.getByRole("button", { name: /save course/i }).click();
    await expect(details.getByRole("status")).toHaveText(/saved/i);

    await page.getByLabel("Upload thumbnail").setInputFiles({ name: "thumb.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByRole("status").filter({ hasText: /thumbnail updated/i })).toBeVisible();

    const lesson = page.getByRole("form", { name: "New lesson" });
    await lesson.getByLabel("Title").fill("First lesson");
    await lesson.getByLabel("Position").fill("0");
    await lesson.getByRole("button", { name: /add lesson/i }).click();
    await expect(page.getByRole("list", { name: "Lessons" }).getByText("First lesson")).toBeVisible();

    const session = page.getByRole("form", { name: "New session" });
    await session.getByLabel("Title").fill("Kickoff call");
    await session.getByLabel("Starts (IST)").fill("2030-01-05T19:00");
    await session.getByLabel("Ends (IST)").fill("2030-01-05T20:00");
    await session.getByLabel("Capacity").fill("10");
    await session.getByLabel("Price (₹)").fill("0");
    await session.getByRole("button", { name: /add session/i }).click();
    const sessionRow = page.getByRole("listitem").filter({ hasText: "Kickoff call" });
    await expect(sessionRow).toBeVisible();
    await sessionRow.getByLabel("Meet link", { exact: true }).fill("https://meet.google.com/e2e-test-abc");
    await sessionRow.getByRole("button", { name: /save link/i }).click();
    await expect(sessionRow.getByRole("status")).toHaveText(/saved/i);

    // Public page reflects the edits immediately (cache tag refreshed).
    await page.goto(`/courses/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("list", { name: "Lessons" }).getByText("First lesson")).toBeVisible();
    await expect(page.locator(`img[src*="course-thumbnails"]`).first()).toBeVisible();

    // Bookings list + CSV for the new session.
    const { data: course } = await db.from("courses").select("id").eq("slug", slug).single();
    const { data: s } = await db.from("class_sessions").select("id").eq("course_id", course!.id).single();
    const { data: me } = await db.from("profiles").select("id").eq("email", email).single();
    await db.from("bookings").insert({ session_id: s!.id, user_id: me!.id, status: "confirmed", amount_paise: 0 });
    await page.goto(`/admin/sessions/${s!.id}`);
    await expect(page.getByRole("cell", { name: email })).toBeVisible();
    const csv = await page.request.get(`/admin/sessions/${s!.id}/bookings.csv`);
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    const text = await csv.text();
    expect(text.split("\r\n")[0]).toBe("email,name,status,amount_inr,booked_at,confirmed_at");
    expect(text).toContain(email);
  } finally {
    const { data: c } = await db.from("courses").select("id").eq("slug", slug).maybeSingle();
    if (c) {
      const { data: files } = await db.storage.from("course-thumbnails").list(c.id);
      if (files?.length) await db.storage.from("course-thumbnails").remove(files.map((f) => `${c.id}/${f.name}`));
      await db.from("courses").delete().eq("id", c.id);
    }
  }
});
