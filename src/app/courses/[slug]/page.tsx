import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/card-skeleton";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Reveal } from "@/components/reveal";
import { getPublishedCourse, listPublishedSlugs } from "@/features/catalog/server/queries";
import { CourseArt } from "@/features/catalog/components/course-art";
import { getCourseLessons, getLesson } from "@/features/lessons/server/queries";
import { LessonList } from "@/features/lessons/components/lesson-list";
import { LessonPlayer } from "@/features/lessons/components/lesson-player";
import { getUpcomingSessions } from "@/features/booking/server/queries";
import { SessionList } from "@/features/booking/components/session-list";

async function CourseSessions({ courseId, slug }: { courseId: string; slug: string }) {
  return <SessionList slug={slug} sessions={await getUpcomingSessions(courseId)} />;
}

async function CourseLessons({
  courseId,
  slug,
  isFree,
  searchParams,
}: {
  courseId: string;
  slug: string;
  isFree: boolean;
  searchParams: PageProps<"/courses/[slug]">["searchParams"];
}) {
  const { lesson: requested } = await searchParams;
  const requestedId = typeof requested === "string" ? requested : null;
  const { lessons, lockedCount } = await getCourseLessons(courseId);
  const currentId = requestedId ?? lessons[0]?.id ?? null;
  const current = currentId ? await getLesson(courseId, currentId) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
      <div>
        {current ? (
          <LessonPlayer lesson={current} />
        ) : (
          <div className="grid aspect-video place-items-center rounded-2xl border border-dashed border-line p-8 text-center">
            <div>
              <p className="text-lg font-light">{requestedId ? "This lesson is locked" : "No lessons yet"}</p>
              <p className="mt-2 text-sm text-muted">
                {requestedId
                  ? "Book a live session for this course to unlock every lesson."
                  : "Lessons for this course are on the way."}
              </p>
            </div>
          </div>
        )}
      </div>
      <div className="lg:sticky lg:top-6 lg:self-start">
        <LessonList slug={slug} lessons={lessons} currentId={current?.id ?? null} lockedCount={lockedCount} isFree={isFree} />
      </div>
    </div>
  );
}

// Prerender published courses at build time; unknown and draft slugs hit notFound().
// Blocking (not streamed) so notFound() can still send a real 404 status.
export const instant = false;

export async function generateStaticParams() {
  const slugs = await listPublishedSlugs();
  // Cache Components needs at least one entry; the placeholder renders the not-found page.
  return (slugs.length ? slugs : ["__none__"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/courses/[slug]">): Promise<Metadata> {
  const course = await getPublishedCourse((await params).slug);
  return course
    ? { title: `${course.title} · Kreaishn Academy`, description: course.summary }
    : { title: "Course not found · Kreaishn Academy" };
}

export default async function CoursePage({ params, searchParams }: PageProps<"/courses/[slug]">) {
  const course = await getPublishedCourse((await params).slug);
  if (!course) notFound();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute inset-0 h-[44rem]" />
      <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 h-[44rem]" />
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 pb-24 pt-8 sm:px-8">
        <Reveal className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <nav data-reveal aria-label="Breadcrumb" className="text-xs text-muted">
              <Link href="/courses" className="hover:text-fg">Courses</Link>
              <span aria-hidden className="mx-2 text-faint">/</span>
              <span className="text-fg/80">{course.title}</span>
            </nav>
            <span data-reveal className="pill mt-6">
              <span className={`size-1.5 rounded-full ${course.isFree ? "bg-emerald-400" : "bg-accent-2"}`} aria-hidden />
              {course.isFree ? "Free course" : "Live cohort"}
            </span>
            <h1 data-reveal className="mt-5 text-[clamp(2.2rem,5vw,3.75rem)] font-light leading-[1.05] tracking-[-0.035em]">
              {course.title}
            </h1>
            <p data-reveal className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">{course.summary}</p>
          </div>
          <div data-reveal className="glass sheen relative aspect-[16/10] overflow-hidden rounded-3xl">
            {course.thumbnailUrl ? (
              <Image src={course.thumbnailUrl} alt="" fill unoptimized priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            ) : (
              <CourseArt slug={course.slug} title={course.title} />
            )}
          </div>
        </Reveal>

        <section aria-labelledby="about" className="glass mt-14 rounded-3xl p-6 sm:p-8">
          <h2 id="about" className="text-lg font-light">About this course</h2>
          <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-muted">{course.description}</p>
        </section>

        <section aria-labelledby="sessions-title" className="mt-14">
          <p className="text-xs font-medium text-accent-2">Live sessions</p>
          <h2 id="sessions-title" className="mb-6 mt-2 text-[clamp(1.6rem,3vw,2.25rem)] font-light tracking-[-0.02em]">
            Book a seat with an instructor
          </h2>
          <Suspense fallback={<CardSkeleton lines={2} className="h-32" />}>
            <CourseSessions courseId={course.id} slug={course.slug} />
          </Suspense>
        </section>

        <section id="player" aria-labelledby="lessons-title" className="mt-14 scroll-mt-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="text-xs font-medium text-accent-2">Lessons</p>
              <h2 id="lessons-title" className="mt-2 text-[clamp(1.6rem,3vw,2.25rem)] font-light tracking-[-0.02em]">
                Learn at your own pace
              </h2>
            </div>
          </div>
          <Suspense fallback={<CardSkeleton lines={5} className="h-80" />}>
            <CourseLessons courseId={course.id} slug={course.slug} isFree={course.isFree} searchParams={searchParams} />
          </Suspense>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
