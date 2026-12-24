import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export function AdminShell({ title, crumbs = [], children }: { title: string; crumbs?: { href: string; label: string }[]; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0 h-[30rem]" />
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 pb-20 pt-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-xs text-muted">
          <Link href="/admin" className="hover:text-fg">Admin</Link>
          {crumbs.map((c) => (
            <span key={c.href}>
              <span aria-hidden className="mx-2 text-faint">/</span>
              <Link href={c.href} className="hover:text-fg">{c.label}</Link>
            </span>
          ))}
        </nav>
        <h1 className="mt-3 text-[clamp(1.8rem,3.5vw,2.5rem)] font-light tracking-[-0.03em]">{title}</h1>
        <div className="mt-8 flex flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}

export function Panel({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id ?? title}-h`} className="glass rounded-3xl p-6 sm:p-8">
      <h2 id={`${id ?? title}-h`} className="mb-5 text-lg font-light">{title}</h2>
      {children}
    </section>
  );
}
