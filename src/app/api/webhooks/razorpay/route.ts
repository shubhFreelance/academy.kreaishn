import { NextResponse, type NextRequest } from "next/server";
import { handleRazorpayWebhook } from "@/features/payments/server/webhook";

// The only place a paid booking is confirmed. The raw body is needed for the signature check.
export async function POST(request: NextRequest) {
  const { status, body } = await handleRazorpayWebhook(await request.text(), request.headers);
  return NextResponse.json(body, { status });
}
