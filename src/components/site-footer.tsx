import Link from "next/link";
import { BrandMark } from "./brand-mark";

const CONTACT_EMAIL = "academy@kreaishn.com";

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-line/50">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-4">
          <BrandMark />
          <p className="max-w-xs text-sm leading-relaxed text-muted">
            Learn to build with AI through free lessons and live, small-group classes.
          </p>
        </div>
        <nav aria-label="Explore" className="flex flex-col gap-2.5 text-sm">
          <p className="mb-1 text-xs uppercase tracking-[0.18em] text-faint">Explore</p>
          <Link href="/courses" className="text-muted hover:text-fg">All courses</Link>
          <Link href="/#program" className="text-muted hover:text-fg">How we teach</Link>
          <Link href="/#path" className="text-muted hover:text-fg">Learning path</Link>
        </nav>
        <nav aria-label="Account" className="flex flex-col gap-2.5 text-sm">
          <p className="mb-1 text-xs uppercase tracking-[0.18em] text-faint">Account</p>
          <Link href="/login" className="text-muted hover:text-fg">Sign in</Link>
          <Link href="/dashboard" className="text-muted hover:text-fg">Dashboard</Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-muted hover:text-fg">{CONTACT_EMAIL}</a>
        </nav>
      </div>
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 pb-8 text-xs text-faint sm:px-8">
        <span>© 2026 Kreaishn Academy</span>
        <span>Made in India</span>
      </div>
    </footer>
  );
}
