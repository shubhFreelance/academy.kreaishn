import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath } from "@/features/auth/schema";
import { publicEnv } from "@/lib/env";
import { isPublishedSlug } from "@/features/catalog/server/published-slugs";

// Refreshes the Supabase session cookie on every request and guards /dashboard and /admin.
// Admin *role* is checked on the server in /admin itself; this only requires a signed-in user.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(toSet) {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getUser() revalidates the token with Supabase Auth (getSession() would trust the cookie).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user && isProtectedPath(pathname)) {
    return redirectTo(`/login?next=${encodeURIComponent(pathname + search)}`);
  }
  if (user && pathname === "/login") return redirectTo("/dashboard");

  // Students never reach /admin (pages and actions also call requireAdmin()).
  if (user && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (data?.role !== "admin") return redirectTo("/dashboard");
  }

  const courseSlug = /^\/courses\/([^/]+)$/.exec(pathname)?.[1];
  if (courseSlug && !(await isPublishedSlug(decodeURIComponent(courseSlug)))) {
    return NextResponse.rewrite(new URL("/page-not-found", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)"],
};
