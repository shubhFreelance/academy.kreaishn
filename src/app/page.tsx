import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

// Holding page: the full animated landing page is built in feature 2.
export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0" />
      <SiteHeader signedIn={false} />
      <main className="relative z-10 mx-auto flex max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-5 text-center">
        <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] font-light tracking-[-0.03em]">
          AI skills for <span className="text-gradient">every builder</span>
        </h1>
        <Link href="/login" className="btn">
          Get started
        </Link>
      </main>
    </div>
  );
}
