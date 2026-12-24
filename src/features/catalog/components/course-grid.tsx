import { CardSkeleton } from "@/components/card-skeleton";
import type { CourseSummary } from "../schema";
import { CourseCard } from "./course-card";

export function CourseGrid({ courses }: { courses: CourseSummary[] }) {
  if (courses.length === 0) {
    return (
      <div className="glass rounded-3xl p-10 text-center text-sm text-muted">
        New courses are on the way. Check back soon.
      </div>
    );
  }
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => (
        <li key={c.id} data-up>
          <CourseCard course={c} />
        </li>
      ))}
    </ul>
  );
}

export function CourseGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} lines={3} className="h-72" />
      ))}
    </div>
  );
}
