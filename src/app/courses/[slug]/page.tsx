import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Reveal } from "@/components/reveal";
import { getPublishedCourse, listPublishedSlugs } from "@/features/catalog/server/queries";
import { CourseArt } from "@/features/catalog/components/course-art";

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

export default async function CoursePage({ params }: PageProps<"/courses/[slug]">) {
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
      </main>
      <SiteFooter />
    </div>
  );
}
