import { afterEach, describe, expect, it, vi } from "vitest";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  RAZORPAY_KEY_ID: "rzp_test",
  RAZORPAY_KEY_SECRET: "secret",
  RAZORPAY_WEBHOOK_SECRET: "whsec",
  RESEND_API_KEY: "re_x",
  EMAIL_FROM: "a@b.com",
};

function stub(vars: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v as string);
}

describe("env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("parses a complete environment", async () => {
    stub(valid);
    vi.stubGlobal("window", undefined);
    const { publicEnv, serverEnv } = await import("./env");
    expect(publicEnv.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
    expect(serverEnv().RAZORPAY_KEY_ID).toBe("rzp_test");
  });

  it("fails fast when a public var is missing", async () => {
    stub({ ...valid, NEXT_PUBLIC_SUPABASE_URL: undefined });
    await expect(import("./env")).rejects.toThrow();
  });

  it("fails when a server secret is missing", async () => {
    stub({ ...valid, RAZORPAY_WEBHOOK_SECRET: "" });
    vi.stubGlobal("window", undefined);
    const { serverEnv } = await import("./env");
    expect(() => serverEnv()).toThrow();
  });

  it("refuses to read secrets in the browser", async () => {
    stub(valid);
    const { serverEnv } = await import("./env");
    expect(() => serverEnv()).toThrow(/browser/);
  });
});
