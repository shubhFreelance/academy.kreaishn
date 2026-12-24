import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Hero } from "@/features/landing/components/hero";
import { LandingMotion } from "@/features/landing/components/landing-motion";
import { CtaBand, LearningPath, Program, Questions, Steps } from "@/features/landing/components/sections";
import { listPublishedCourses } from "@/features/catalog/server/queries";
import { CourseGrid } from "@/features/catalog/components/course-grid";

export default async function Home() {
  // Cached (tag "courses"), so the whole page prerenders; admin edits revalidate it.
  const { courses, nextCursor } = await listPublishedCourses(null);

  return (
    <LandingMotion>
      <div className="relative">
        <div className="absolute inset-x-0 top-0 z-30">
          <SiteHeader />
        </div>
        <main>
          <Hero />
          <Program />

          <section id="courses" aria-labelledby="courses-title" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 sm:px-8">
            <div data-up className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-accent-2">Courses</p>
                <h2 id="courses-title" className="mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] font-light leading-tight tracking-[-0.03em]">
                  Pick your next skill
                </h2>
              </div>
              <Link href="/courses" className="btn-ghost">
                {nextCursor ? "View all courses" : "Browse the catalog"}
              </Link>
            </div>
            <CourseGrid courses={courses.slice(0, 6)} />
          </section>

          <LearningPath />
          <Steps />
          <CtaBand />
          <Questions />
        </main>
        <SiteFooter />
      </div>
    </LandingMotion>
  );
}
