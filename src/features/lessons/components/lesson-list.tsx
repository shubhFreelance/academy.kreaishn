import Link from "next/link";
import { formatDuration, type LessonListItem } from "../schema";

export function LessonList({
  slug,
  lessons,
  currentId,
  lockedCount,
  isFree,
}: {
  slug: string;
  lessons: LessonListItem[];
  currentId: string | null;
  lockedCount: number;
  isFree: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {lessons.length > 0 ? (
        <ol aria-label="Lessons" className="flex flex-col gap-1.5">
          {lessons.map((l, i) => {
            const current = l.id === currentId;
            return (
              <li key={l.id}>
                <Link
                  href={`/courses/${slug}?lesson=${l.id}#player`}
                  aria-current={current ? "true" : undefined}
                  scroll={false}
                  className={`group flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                    current
                      ? "border-accent-2/60 bg-accent/15 text-fg"
                      : "border-transparent text-muted hover:border-line hover:bg-white/[0.03] hover:text-fg"
                  }`}
                >
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-full border text-[11px] ${
                      current ? "border-accent-2 bg-accent text-white" : "border-line text-muted"
                    }`}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1">{l.title}</span>
                  {l.isPreview && !isFree && (
                    <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] text-accent-2">Preview</span>
                  )}
                  {formatDuration(l.durationSeconds) && (
                    <span className="text-[11px] text-faint group-hover:text-muted">{formatDuration(l.durationSeconds)}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-muted">Lessons for this course are coming soon.</p>
      )}

      {lockedCount > 0 && (
        <p className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden className="shrink-0 text-accent-2">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          {lockedCount} more {lockedCount === 1 ? "lesson unlocks" : "lessons unlock"} when you book a live session.
        </p>
      )}
    </div>
  );
}
