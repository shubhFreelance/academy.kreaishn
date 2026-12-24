import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createOrder, verifyWebhookSignature } from "./razorpay";

const SECRET = "whsec_test";
const sign = (body: string, secret = SECRET) => createHmac("sha256", secret).update(body).digest("hex");

describe("verifyWebhookSignature", () => {
  const body = '{"event":"payment.captured"}';
  it("accepts the HMAC-SHA256 of the raw body", () => {
    expect(verifyWebhookSignature(body, sign(body), SECRET)).toBe(true);
  });
  it("rejects a signature made with another secret", () => {
    expect(verifyWebhookSignature(body, sign(body, "other"), SECRET)).toBe(false);
  });
  it("rejects a body that changed by one byte", () => {
    expect(verifyWebhookSignature(body + " ", sign(body), SECRET)).toBe(false);
  });
  it.each([null, "", "abc", "zz".repeat(32)])("rejects malformed signature %s", (sig) => {
    expect(verifyWebhookSignature(body, sig, SECRET)).toBe(false);
  });
});

describe("createOrder", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("creates an INR order for the given paise with basic auth", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "order_123", amount: 99900 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const order = await createOrder({ amountPaise: 99900, receipt: "b1", notes: { booking_id: "b1" } }, { keyId: "rzp_test_x", keySecret: "s" });
    expect(order).toEqual({ id: "order_123" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from("rzp_test_x:s").toString("base64")}`);
    expect(JSON.parse(init.body)).toEqual({ amount: 99900, currency: "INR", receipt: "b1", notes: { booking_id: "b1" } });
  });

  it("throws when Razorpay rejects the request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"error":{}}', { status: 401 })));
    await expect(createOrder({ amountPaise: 100, receipt: "b", notes: {} }, { keyId: "k", keySecret: "s" })).rejects.toThrow(/401/);
  });

  it("refuses non-integer or non-positive amounts", async () => {
    await expect(createOrder({ amountPaise: 99.5, receipt: "b", notes: {} }, { keyId: "k", keySecret: "s" })).rejects.toThrow();
    await expect(createOrder({ amountPaise: 0, receipt: "b", notes: {} }, { keyId: "k", keySecret: "s" })).rejects.toThrow();
  });
});
