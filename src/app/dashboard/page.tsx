import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";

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

export default function DashboardPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0" />
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
      <SiteHeader signedIn />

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

          <section data-reveal aria-labelledby="upcoming" className="glass sheen mt-10 rounded-3xl p-6 sm:p-8">
            <h2 id="upcoming" className="text-lg font-light">
              Your upcoming sessions
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted">
              You haven&apos;t booked a live class yet. Pick a course to see its upcoming sessions.
            </p>
            <Link href="/#courses" className="btn mt-6">
              Browse courses
            </Link>
          </section>
        </main>
      </Reveal>
    </div>
  );
}
