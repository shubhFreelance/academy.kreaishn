import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0" />
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0" />
      <SiteHeader />
      <main className="relative z-10 mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-5 text-center">
        <p className="text-gradient text-7xl font-extralight tracking-[-0.05em]">404</p>
        <h1 className="mt-4 text-2xl font-light">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-sm text-muted">It may have moved, or the course isn&apos;t published yet.</p>
        <Link href="/courses" className="btn mt-8">Browse courses</Link>
      </main>
    </div>
  );
}
