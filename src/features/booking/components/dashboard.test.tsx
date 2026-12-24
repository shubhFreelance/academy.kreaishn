import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));
vi.mock("../server/actions", () => ({ cancelBooking: vi.fn(), bookFreeSession: vi.fn() }));
vi.mock("@/features/payments/server/actions", () => ({ startPaidBooking: vi.fn() }));

const { HoldCountdown } = await import("./hold-countdown");
const { UpcomingBookingList, PastBookingList } = await import("./dashboard-bookings");

const session = { id: "s1", title: "Session 1", startsAt: "2027-01-01T13:30:00Z", endsAt: "2027-01-01T14:30:00Z" };
const course = { title: "Build AI Agents Live", slug: "build-ai-agents-live" };

describe("HoldCountdown", () => {
  afterEach(() => vi.useRealTimers());

  it("counts down and refreshes when the hold expires", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T10:00:00Z"));
    render(<HoldCountdown expiresAt="2027-01-01T10:01:05Z" />);
    expect(screen.getByRole("timer")).toHaveTextContent("1:05 left to pay");
    act(() => vi.advanceTimersByTime(66_000));
    expect(screen.getByRole("timer")).toHaveTextContent(/hold expired/i);
    expect(refresh).toHaveBeenCalled();
  });
});

describe("UpcomingBookingList", () => {
  it("shows countdown, complete payment and cancel for a pending booking", () => {
    render(
      <UpcomingBookingList
        bookings={[{ id: "b1", status: "pending", amountPaise: 99900, holdExpiresAt: new Date(Date.now() + 600_000).toISOString(), session, course, meetUrl: null }]}
      />,
    );
    expect(screen.getByRole("timer")).toHaveTextContent(/left to pay/);
    expect(screen.getByRole("button", { name: /complete payment/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel booking/i })).toBeInTheDocument();
  });

  it("shows join and cancel for a confirmed booking", () => {
    render(
      <UpcomingBookingList
        bookings={[{ id: "b1", status: "confirmed", amountPaise: 0, holdExpiresAt: null, session, course, meetUrl: "https://meet.google.com/x" }]}
      />,
    );
    expect(screen.getByRole("link", { name: /join session/i })).toHaveAttribute("href", "https://meet.google.com/x");
    expect(screen.getByRole("button", { name: /cancel booking/i })).toBeInTheDocument();
  });

  it("has an empty state", () => {
    render(<UpcomingBookingList bookings={[]} />);
    expect(screen.getByRole("link", { name: /browse courses/i })).toBeInTheDocument();
  });
});

describe("PastBookingList", () => {
  it("labels each past booking's status", () => {
    render(
      <PastBookingList
        bookings={[
          { id: "p1", status: "confirmed", session, course },
          { id: "p2", status: "cancelled", session, course },
          { id: "p3", status: "expired", session, course },
        ]}
        nextCursor="abc"
      />,
    );
    expect(screen.getByText("Attended")).toBeInTheDocument();
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("Not paid")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /older bookings/i })).toHaveAttribute("href", "/dashboard?before=abc#past");
  });
});
