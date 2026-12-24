import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// The only module that talks to Razorpay. Tests mock it at this boundary.

const orderResponse = z.object({ id: z.string().startsWith("order_") });

export async function createOrder(
  input: { amountPaise: number; receipt: string; notes: Record<string, string> },
  creds: { keyId: string; keySecret: string },
): Promise<{ id: string }> {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw new Error("createOrder: amount must be a positive integer number of paise");
  }
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount: input.amountPaise, currency: "INR", receipt: input.receipt, notes: input.notes }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status}`);
  return { id: orderResponse.parse(await res.json()).id };
}

/** x-razorpay-signature = hex HMAC-SHA256 of the RAW request body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
