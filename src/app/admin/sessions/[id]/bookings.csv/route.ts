import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/features/admin/server/guard";
import { paiseToRupees, toCsv, UUID_RE } from "@/features/admin/schema";
import { createClient } from "@/lib/supabase/server";

const MAX_ROWS = 5000;

export async function GET(_req: NextRequest, { params }: RouteContext<"/admin/sessions/[id]/bookings.csv">) {
  const { id } = await params;
  if (!UUID_RE.test(id) || !(await isAdmin())) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("status, amount_paise, created_at, confirmed_at, profiles!inner(email, full_name)")
    .eq("session_id", id)
    .order("created_at", { ascending: true })
    .limit(MAX_ROWS);
  if (error) return new NextResponse("Export failed", { status: 500 });

  const csv = toCsv(
    ["email", "name", "status", "amount_inr", "booked_at", "confirmed_at"],
    (data ?? []).map((b) => [b.profiles.email, b.profiles.full_name, b.status, paiseToRupees(b.amount_paise), b.created_at, b.confirmed_at]),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bookings-${id}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
