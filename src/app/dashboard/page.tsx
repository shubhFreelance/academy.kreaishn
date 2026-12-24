import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";
import { CardSkeleton } from "@/components/card-skeleton";
import { getMyUpcomingBookings } from "@/features/booking/server/queries";
import { formatSessionTime } from "@/features/booking/schema";

async function UpcomingBookings() {
  const bookings = await getMyUpcomingBookings();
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
        <li key={b.id} className="flex flex-col gap-3 rounded-2xl border border-line/70 bg-bg/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-accent-2">
              <Link href={`/courses/${b.course.slug}`} className="hover:text-fg">{b.course.title}</Link>
            </p>
            <p className="mt-1 text-base text-fg">{b.session.title}</p>
            <p className="mt-0.5 text-sm text-muted">{formatSessionTime(b.session.startsAt, b.session.endsAt)}</p>
          </div>
          {b.status === "confirmed" && b.meetUrl ? (
            <a href={b.meetUrl} target="_blank" rel="noopener noreferrer" className="btn px-5 py-2 text-xs">
              Join session
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : b.status === "confirmed" ? (
            <span className="text-xs text-muted">Meet link coming soon</span>
          ) : (
            <span className="text-xs text-amber-300">Confirming payment…</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export const metadata: Metadata = { title: "Dashboard · Kreaishn Academy" };

async function Greeting() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", user.id)
    .single();
  const name = profile?.full_name?.split(" ")[0];

  return (
    <>
      <h1 className="mt-3 text-[clamp(2rem,4vw,3rem)] font-light tracking-[-0.03em]">
        {name ? (
          <>
            Welcome back, <span className="text-gradient">{name}</span>
          </>
        ) : (
          <>
            Welcome to <span className="text-gradient">Kreaishn Academy</span>
          </>
        )}
      </h1>
      <p className="mt-2 text-sm text-muted">
        Signed in as <span className="text-fg">{profile?.email ?? user.email}</span>
      </p>
    </>
  );
}

async function PaymentBanner({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const { payment } = await searchParams;
  if (payment !== "processing") return null;
  return (
    <p role="status" className="glass mt-6 rounded-2xl px-5 py-4 text-sm text-fg">
      Payment received. We&apos;re confirming your seat with Razorpay; it shows as confirmed here within a minute.
      Refresh if it still says pending.
    </p>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0" />
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
      <SiteHeader />

      <Reveal className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-8 sm:px-8">
        <main>
          <p data-reveal className="text-xs font-medium uppercase tracking-[0.2em] text-accent-2">
            Dashboard
          </p>
          <div data-reveal>
            <Suspense
              fallback={
                <div role="status" aria-label="Loading" className="mt-3 space-y-3">
                  <div className="h-10 w-80 max-w-full animate-pulse rounded-full bg-accent-2/10" />
                  <div className="h-4 w-56 animate-pulse rounded-full bg-white/[0.06]" />
                </div>
              }
            >
              <Greeting />
            </Suspense>
          </div>

          <Suspense fallback={null}>
            <PaymentBanner searchParams={searchParams} />
          </Suspense>

          <section data-reveal aria-labelledby="upcoming" className="glass sheen mt-10 rounded-3xl p-6 sm:p-8">
            <h2 id="upcoming" className="text-lg font-light">
              Your upcoming sessions
            </h2>
            <Suspense fallback={<CardSkeleton lines={2} className="mt-5 !p-0 !border-0 !bg-transparent !shadow-none" />}>
              <UpcomingBookings />
            </Suspense>
          </section>
        </main>
      </Reveal>
    </div>
  );
}
