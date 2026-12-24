import { formatDuration, parseVideo, type LessonDetail } from "../schema";

export function LessonPlayer({ lesson }: { lesson: LessonDetail }) {
  const video = parseVideo(lesson.videoUrl);
  return (
    <article className="flex flex-col gap-5">
      {video && (
        <div className="glass relative aspect-video overflow-hidden rounded-2xl">
          {video.kind === "embed" ? (
            <iframe
              src={video.src}
              title={lesson.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className="absolute inset-0 size-full"
            />
          ) : (
            <video src={video.src} controls preload="metadata" className="absolute inset-0 size-full bg-black" aria-label={lesson.title} />
          )}
        </div>
      )}
      <div className={video ? "" : "glass sheen rounded-2xl p-6 sm:p-8"}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xl font-light tracking-tight">{lesson.title}</h3>
          {formatDuration(lesson.durationSeconds) && (
            <span className="text-xs text-muted">{formatDuration(lesson.durationSeconds)}</span>
          )}
        </div>
        {lesson.body && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{lesson.body}</p>}
      </div>
    </article>
  );
}
