import Image from "next/image";
import Link from "next/link";
import type { CourseSummary } from "../schema";
import { CourseArt } from "./course-art";

export function CourseCard({ course }: { course: CourseSummary }) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="glass sheen group flex h-full flex-col overflow-hidden rounded-3xl transition duration-300 hover:-translate-y-1 hover:border-accent-2/50"
    >
      <div className="relative aspect-[16/10] overflow-hidden border-b border-line/60">
        {course.thumbnailUrl ? (
          <Image
            src={course.thumbnailUrl}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="size-full transition duration-500 group-hover:scale-105">
            <CourseArt slug={course.slug} title={course.title} />
          </div>
        )}
        <span className="pill absolute left-4 top-4 backdrop-blur">
          <span className={`size-1.5 rounded-full ${course.isFree ? "bg-emerald-400" : "bg-accent-2"}`} aria-hidden />
          {course.isFree ? "Free" : "Live cohort"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-6">
        <h3 className="text-lg font-normal tracking-tight text-fg">{course.title}</h3>
        <p className="line-clamp-2 text-sm leading-relaxed text-muted">{course.summary}</p>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs text-accent-2 transition group-hover:gap-2.5">
          View course
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </div>
    </Link>
  );
}
