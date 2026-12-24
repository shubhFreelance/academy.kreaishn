import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Reveal } from "@/components/reveal";
import { listPublishedCourses } from "@/features/catalog/server/queries";
import { CourseGrid, CourseGridSkeleton } from "@/features/catalog/components/course-grid";

export const metadata: Metadata = {
  title: "Courses · Kreaishn Academy",
  description: "Free AI lessons and live, small-group classes.",
};

async function CatalogPage({ searchParams }: Pick<PageProps<"/courses">, "searchParams">) {
  const { after } = await searchParams;
  const cursor = typeof after === "string" ? after : null;
  const { courses, nextCursor } = await listPublishedCourses(cursor);

  return (
    <>
      <CourseGrid courses={courses} />
      <nav aria-label="Pagination" className="mt-12 flex justify-center gap-3">
        {cursor && (
          <Link href="/courses" className="btn-ghost">
            Back to newest
          </Link>
        )}
        {nextCursor && (
          <Link href={`/courses?after=${nextCursor}`} className="btn">
            More courses
          </Link>
        )}
      </nav>
    </>
  );
}

export default function CoursesPage({ searchParams }: PageProps<"/courses">) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0 h-[40rem]" />
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 h-[40rem]" />
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 pb-24 pt-10 sm:px-8">
        <Reveal>
          <p data-reveal className="text-xs font-medium text-accent-2">Catalog</p>
          <h1 data-reveal className="mt-3 text-[clamp(2.2rem,5vw,3.75rem)] font-light leading-[1.05] tracking-[-0.035em]">
            Every course, <span className="text-gradient">one place</span>
          </h1>
          <p data-reveal className="mt-4 max-w-lg text-[15px] text-muted">
            Free courses you can start right now, and live cohorts with a real instructor.
          </p>
        </Reveal>
        <div className="mt-12">
          <Suspense fallback={<CourseGridSkeleton count={6} />}>
            <CatalogPage searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
