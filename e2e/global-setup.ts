import { createClient } from "@supabase/supabase-js";

// Seed sessions must start empty each run (the free Q&A has a single seat).
export default async function globalSetup() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // CI provides env vars directly.
  }
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const seeded = ["d0000000-0000-0000-0000-000000000001", "d0000000-0000-0000-0000-000000000002", "d0000000-0000-0000-0000-000000000003"];
  const { error: delError } = await admin.from("bookings").delete().in("session_id", seeded);
  if (delError) throw new Error(`reset bookings: ${delError.message}`);
  const { error: seatError } = await admin.from("class_sessions").update({ seats_booked: 0 }).in("id", seeded);
  if (seatError) throw new Error(`reset seats: ${seatError.message}`);
}
