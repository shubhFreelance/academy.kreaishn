import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("../server/actions", () => ({
  sendMagicLink: vi.fn(),
  signInWithGoogle: vi.fn(),
}));

const { LoginForm } = await import("./login-form");

describe("LoginForm", () => {
  it("has a labelled email field, a magic link button and a Google button", () => {
    render(<LoginForm next="/dashboard" />);
    expect(screen.getByLabelText(/email/i)).toHaveAttribute("type", "email");
    expect(screen.getByRole("button", { name: /send magic link/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /continue with google/i })).toBeInTheDocument();
  });

  it("shows a friendly message for a callback error", () => {
    render(<LoginForm next="/dashboard" error="auth" />);
    expect(screen.getByRole("alert")).toHaveTextContent(/link has expired|couldn.t sign you in/i);
  });
});
