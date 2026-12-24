import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { signOut } from "@/features/auth/server/actions";

export function SiteHeader({ signedIn, hideAuth = false }: { signedIn: boolean; hideAuth?: boolean }) {
  return (
    <header className="relative z-20">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-1 text-xs sm:gap-2">
          <Link href="/#courses" className="rounded-full px-3 py-2 text-muted transition hover:text-fg">
            Courses
          </Link>
          {signedIn ? (
            <>
              <Link href="/dashboard" className="rounded-full px-3 py-2 text-muted transition hover:text-fg">
                Dashboard
              </Link>
              <form action={signOut}>
                <button type="submit" className="btn px-4 py-1.5 text-xs">
                  Sign out
                </button>
              </form>
            </>
          ) : hideAuth ? null : (
            <Link href="/login" className="btn px-4 py-1.5 text-xs">
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
