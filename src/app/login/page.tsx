import type { Metadata } from "next";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/card-skeleton";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";
import { LoginForm } from "@/features/auth/components/login-form";
import { AiCore } from "@/features/auth/components/ai-core";
import { safeNextPath } from "@/features/auth/schema";

export const metadata: Metadata = {
  title: "Sign in · Kreaishn Academy",
  description: "Sign in with Google or a magic link to book live AI classes.",
};

async function LoginFormFromParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? params.error : undefined;
  return <LoginForm next={next} error={error} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0" />
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0" />

      <SiteHeader signedIn={false} hideAuth />

      <Reveal className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[1fr_1.05fr]">
        <main className="flex flex-col gap-7">
          <ul className="flex flex-wrap gap-2" data-reveal aria-label="What you get">
            {["Learn AI", "Live classes", "Build real projects"].map((t) => (
              <li key={t} className="pill">
                <span className="pill-dot" aria-hidden />
                {t}
              </li>
            ))}
          </ul>

          <h1 data-reveal className="text-[clamp(2.3rem,5vw,3.75rem)] font-light leading-[1.05] tracking-[-0.03em]">
            <span aria-hidden className="mr-2 font-extralight text-accent-2/80">/</span>
            Sign in and start <span className="text-gradient">building with AI</span>
          </h1>
          <p data-reveal className="max-w-md text-[15px] leading-relaxed text-muted">
            One account for free lessons, live class bookings and your meet links.
          </p>

          <div data-reveal className="glass sheen w-full max-w-md rounded-3xl p-6 sm:p-8">
            <Suspense fallback={<CardSkeleton lines={4} className="!border-0 !bg-transparent !p-0 !shadow-none" />}>
              <LoginFormFromParams searchParams={searchParams} />
            </Suspense>
          </div>
        </main>

        <div data-reveal className="hidden lg:block">
          <AiCore />
        </div>
      </Reveal>
    </div>
  );
}
