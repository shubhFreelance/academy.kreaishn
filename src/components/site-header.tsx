import Link from "next/link";
import { Suspense } from "react";
import { BrandMark } from "./brand-mark";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/features/auth/server/actions";

async function AuthNav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Link href="/login" className="btn px-4 py-1.5 text-xs">
        Sign in
      </Link>
    );
  }
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return (
    <>
      {profile?.role === "admin" && (
        <Link href="/admin" className="rounded-full px-3 py-2 text-muted transition hover:text-fg">
          Admin
        </Link>
      )}
      <Link href="/dashboard" className="rounded-full px-3 py-2 text-muted transition hover:text-fg">
        Dashboard
      </Link>
      <form action={signOut}>
        <button type="submit" className="btn px-4 py-1.5 text-xs">
          Sign out
        </button>
      </form>
    </>
  );
}

/** Static header shell; the signed-in part streams in so pages stay prerenderable. */
export function SiteHeader({ hideAuth = false }: { hideAuth?: boolean }) {
  return (
    <header className="relative z-20">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-1 text-xs sm:gap-2">
          <Link href="/courses" className="rounded-full px-3 py-2 text-muted transition hover:text-fg">
            Courses
          </Link>
          {!hideAuth && (
            <Suspense fallback={<span className="h-7 w-16 animate-pulse rounded-full bg-accent/20" />}>
              <AuthNav />
            </Suspense>
          )}
        </div>
      </nav>
    </header>
  );
}
