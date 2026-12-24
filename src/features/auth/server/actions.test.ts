import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  signInWithOtp: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
};
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const { sendMagicLink, signInWithGoogle, signOut } = await import("./actions");

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

describe("auth actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends a magic link that returns through /auth/callback with a safe next", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: null });
    const state = await sendMagicLink(undefined, form({ email: "ada@example.com", next: "/courses/x" }));
    expect(state).toEqual({ status: "sent", email: "ada@example.com" });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: "ada@example.com",
      options: {
        emailRedirectTo: "http://localhost:3000/auth/callback?next=%2Fcourses%2Fx",
        shouldCreateUser: true,
      },
    });
  });

  it("rejects an invalid email without calling Supabase", async () => {
    const state = await sendMagicLink(undefined, form({ email: "nope" }));
    expect(state).toEqual({ status: "error", message: "Enter a valid email address." });
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("drops an open-redirect next", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: null });
    await sendMagicLink(undefined, form({ email: "ada@example.com", next: "https://evil.com" }));
    expect(auth.signInWithOtp.mock.calls[0][0].options.emailRedirectTo).toBe(
      "http://localhost:3000/auth/callback?next=%2Fdashboard",
    );
  });

  it("returns a friendly error when Supabase fails", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: { message: "boom", status: 500 } });
    const state = await sendMagicLink(undefined, form({ email: "ada@example.com" }));
    expect(state).toEqual({ status: "error", message: "We couldn't send the link. Please try again." });
  });

  it("tells the user to slow down when rate limited", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: { message: "rate", status: 429 } });
    const state = await sendMagicLink(undefined, form({ email: "ada@example.com" }));
    expect(state?.status === "error" && state.message).toMatch(/too many/i);
  });

  // Google OAuth is mocked at the Supabase boundary: the real provider can't run locally.
  it("redirects to the Google consent URL", async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.google.com/o/oauth2" }, error: null });
    await expect(signInWithGoogle(form({ next: "/dashboard" }))).rejects.toThrow(
      "REDIRECT:https://accounts.google.com/o/oauth2",
    );
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "http://localhost:3000/auth/callback?next=%2Fdashboard" },
    });
  });

  it("sends the user back to /login with an error when Google setup fails", async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: { url: null }, error: { message: "disabled" } });
    await expect(signInWithGoogle(form({}))).rejects.toThrow("REDIRECT:/login?error=oauth");
  });

  it("signs out and returns home", async () => {
    auth.signOut.mockResolvedValue({ error: null });
    await expect(signOut()).rejects.toThrow("REDIRECT:/");
    expect(auth.signOut).toHaveBeenCalled();
  });
});
