import Link from "next/link";
import { PayButton } from "@/features/payments/components/pay-button";
import { formatSessionTime } from "../schema";
import type { MyBooking, PastBooking } from "../server/queries";
import { CancelButton } from "./cancel-button";
import { HoldCountdown } from "./hold-countdown";

function BookingHeader({ booking }: { booking: Pick<MyBooking, "session" | "course"> }) {
  return (
    <div>
      <p className="text-xs text-accent-2">
        <Link href={`/courses/${booking.course.slug}`} className="hover:text-fg">
          {booking.course.title}
        </Link>
      </p>
      <p className="mt-1 text-base text-fg">{booking.session.title}</p>
      <p className="mt-0.5 text-sm text-muted">{formatSessionTime(booking.session.startsAt, booking.session.endsAt)}</p>
    </div>
  );
}

export function UpcomingBookingList({ bookings }: { bookings: MyBooking[] }) {
  if (bookings.length === 0) {
    return (
      <>
        <p className="mt-2 max-w-md text-sm text-muted">
          You haven&apos;t booked a live class yet. Pick a course to see its upcoming sessions.
        </p>
        <Link href="/courses" className="btn mt-6">
          Browse courses
        </Link>
      </>
    );
  }
  return (
    <ul className="mt-5 flex flex-col gap-3">
      {bookings.map((b) => (
        <li
          key={b.id}
          className="flex flex-col gap-4 rounded-2xl border border-line/70 bg-bg/40 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <BookingHeader booking={b} />
          <div className="flex flex-col items-start gap-2 sm:items-end">
            {b.status === "pending" ? (
              <>
                {b.holdExpiresAt && <HoldCountdown expiresAt={b.holdExpiresAt} />}
                <PayButton sessionId={b.session.id} slug={b.course.slug} label="Complete payment" />
              </>
            ) : b.meetUrl ? (
              <a href={b.meetUrl} target="_blank" rel="noopener noreferrer" className="btn px-5 py-2 text-xs">
                Join session
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span className="text-xs text-muted">Meet link coming soon</span>
            )}
            <CancelButton bookingId={b.id} paid={b.status === "confirmed" && b.amountPaise > 0} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const PAST_LABEL: Record<PastBooking["status"], { text: string; tone: string }> = {
  confirmed: { text: "Attended", tone: "text-emerald-300" },
  cancelled: { text: "Cancelled", tone: "text-muted" },
  expired: { text: "Not paid", tone: "text-muted" },
  pending: { text: "Not paid", tone: "text-muted" },
};

export function PastBookingList({ bookings, nextCursor }: { bookings: PastBooking[]; nextCursor: string | null }) {
  if (bookings.length === 0) return <p className="mt-2 text-sm text-muted">Sessions you&apos;ve booked will show here once they start.</p>;
  return (
    <>
      <ul className="mt-5 flex flex-col gap-3">
        {bookings.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-4 rounded-2xl border border-line/50 p-4 opacity-90">
            <BookingHeader booking={b} />
            <span className={`text-xs ${PAST_LABEL[b.status].tone}`}>{PAST_LABEL[b.status].text}</span>
          </li>
        ))}
      </ul>
      {nextCursor && (
        <Link href={`/dashboard?before=${nextCursor}#past`} className="btn-ghost mt-5">
          Older bookings
        </Link>
      )}
    </>
  );
}
