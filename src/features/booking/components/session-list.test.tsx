import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("../server/actions", () => ({ bookFreeSession: vi.fn() }));
vi.mock("@/features/payments/server/actions", () => ({ startPaidBooking: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
const { SessionList } = await import("./session-list");

const base = {
  title: "Free live Q&A",
  startsAt: "2027-01-01T13:30:00Z",
  endsAt: "2027-01-01T14:30:00Z",
  pricePaise: 0,
  myStatus: null,
};

describe("SessionList", () => {
  it("shows seats left and a Book button for an open free session", () => {
    render(<SessionList slug="c" sessions={[{ ...base, id: "s1", capacity: 5, seatsBooked: 2 }]} />);
    expect(screen.getByText("3 seats left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /book free seat/i })).toBeInTheDocument();
  });

  it("shows Session full with no Book button when no seats are left", () => {
    render(<SessionList slug="c" sessions={[{ ...base, id: "s1", capacity: 1, seatsBooked: 1 }]} />);
    expect(screen.getByText("Session full")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /book/i })).toBeNull();
  });

  it("shows the booked state with a link to the dashboard", () => {
    render(<SessionList slug="c" sessions={[{ ...base, id: "s1", capacity: 1, seatsBooked: 1, myStatus: "confirmed" }]} />);
    expect(screen.getByText(/you.re booked/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /dashboard/i })).toHaveAttribute("href", "/dashboard");
  });

  it("offers paid checkout with the price for paid sessions", () => {
    render(<SessionList slug="c" sessions={[{ ...base, id: "s1", capacity: 5, seatsBooked: 0, pricePaise: 99900 }]} />);
    expect(screen.getByText("₹999")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Book · ₹999" })).toBeInTheDocument();
  });

  it("lets a user with a pending booking complete payment", () => {
    render(
      <SessionList slug="c" sessions={[{ ...base, id: "s1", capacity: 5, seatsBooked: 1, pricePaise: 99900, myStatus: "pending" }]} />,
    );
    expect(screen.getByRole("button", { name: /complete payment/i })).toBeInTheDocument();
  });

  it("explains when there are no upcoming sessions", () => {
    render(<SessionList slug="c" sessions={[]} />);
    expect(screen.getByText(/no upcoming sessions/i)).toBeInTheDocument();
  });
});
