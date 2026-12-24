import Link from "next/link";
import { formatINR, formatSessionTime, seatsLeft, type UpcomingSession } from "../schema";
import { BookButton } from "./book-button";
import { PayButton } from "@/features/payments/components/pay-button";

function Action({ session, slug }: { session: UpcomingSession; slug: string }) {
  if (session.myStatus === "confirmed") {
    return (
      <div className="flex flex-col items-end gap-1 text-right">
        <span className="inline-flex items-center gap-1.5 text-sm text-emerald-300">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="m5 12 5 5 9-10" />
          </svg>
          You&apos;re booked
        </span>
        <Link href="/dashboard" className="text-xs text-accent-2 hover:text-fg">
          Meet link on your dashboard
        </Link>
      </div>
    );
  }
  if (session.myStatus === "pending") {
    return <PayButton sessionId={session.id} slug={slug} label="Complete payment" />;
  }
  if (seatsLeft(session) === 0) {
    return <span className="rounded-full border border-line px-4 py-2 text-xs text-muted">Session full</span>;
  }
  if (session.pricePaise > 0) {
    return <PayButton sessionId={session.id} slug={slug} label={`Book · ${formatINR(session.pricePaise)}`} />;
  }
  return <BookButton sessionId={session.id} slug={slug} />;
}

export function SessionList({ slug, sessions }: { slug: string; sessions: UpcomingSession[] }) {
  if (sessions.length === 0) {
    return <p className="glass rounded-3xl p-6 text-sm text-muted">No upcoming sessions right now. Check back soon.</p>;
  }
  return (
    <ul aria-label="Upcoming sessions" className="flex flex-col gap-3">
      {sessions.map((s) => {
        const left = seatsLeft(s);
        const fill = Math.min(100, (s.seatsBooked / s.capacity) * 100);
        return (
          <li key={s.id} className="glass sheen flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-normal text-fg">{s.title}</h3>
                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] text-accent-2">{formatINR(s.pricePaise)}</span>
              </div>
              <p className="mt-1 text-sm text-muted">{formatSessionTime(s.startsAt, s.endsAt)}</p>
              <div className="mt-3 flex items-center gap-3">
                <span aria-hidden className="h-1 w-32 overflow-hidden rounded-full bg-line/60">
                  <span className="block h-full rounded-full bg-accent-2" style={{ width: `${fill}%` }} />
                </span>
                <span className="text-xs text-muted" data-seats-left={left}>
                  {left === 0 ? "No seats left" : `${left} ${left === 1 ? "seat" : "seats"} left`}
                </span>
              </div>
            </div>
            <Action session={s} slug={slug} />
          </li>
        );
      })}
    </ul>
  );
}
