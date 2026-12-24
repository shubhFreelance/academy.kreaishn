import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/card-skeleton";
import { AdminShell, Panel } from "@/features/admin/components/admin-shell";
import { getSessionBookings } from "@/features/admin/server/queries";
import { UUID_RE } from "@/features/admin/schema";
import { formatINR, formatSessionTime } from "@/features/booking/schema";

export const metadata: Metadata = { title: "Bookings · Admin", robots: { index: false } };

const when = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

async function Bookings({ params, searchParams }: PageProps<"/admin/sessions/[id]">) {
  const { id } = await params;
  const { after } = await searchParams;
  if (!UUID_RE.test(id)) notFound();
  const result = await getSessionBookings(id, typeof after === "string" ? after : null);
  if (!result) notFound();
  const { session, bookings, nextCursor } = result;

  return (
    <AdminShell
      title={session.title}
      crumbs={[
        { href: `/admin/courses/${session.courses.id}`, label: session.courses.title },
        { href: `/admin/sessions/${session.id}`, label: "Bookings" },
      ]}
    >
      <p className="-mt-4 text-sm text-muted">
        {formatSessionTime(session.starts_at, session.ends_at)} · {formatINR(session.price_paise)} · {session.seats_booked}/{session.capacity} seats taken
      </p>
      <Panel title="Bookings">
        <div className="mb-4 flex justify-end">
          <a href={`/admin/sessions/${session.id}/bookings.csv`} className="btn px-5 py-2 text-xs" download>
            Export CSV
          </a>
        </div>
        {bookings.length === 0 ? (
          <p className="text-sm text-muted">No bookings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-normal">Email</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Name</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Amount</th>
                  <th scope="col" className="py-2 font-normal">Booked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/50">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 text-fg">{b.profiles.email}</td>
                    <td className="py-2.5 pr-4 text-muted">{b.profiles.full_name ?? "—"}</td>
                    <td className="py-2.5 pr-4 capitalize">{b.status}</td>
                    <td className="py-2.5 pr-4">{formatINR(b.amount_paise)}</td>
                    <td className="py-2.5 text-muted">{when.format(new Date(b.created_at))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {nextCursor && <Link href={`/admin/sessions/${session.id}?after=${nextCursor}`} className="btn-ghost mt-4">More bookings</Link>}
      </Panel>
    </AdminShell>
  );
}

export default function AdminSessionPage(props: PageProps<"/admin/sessions/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-6xl px-5 pt-24 sm:px-8"><CardSkeleton lines={6} className="h-80" /></div>}>
      <Bookings {...props} />
    </Suspense>
  );
}
