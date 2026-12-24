import { z } from "zod";

export type LessonListItem = {
  id: string;
  title: string;
  position: number;
  isPreview: boolean;
  durationSeconds: number | null;
};

export type LessonDetail = {
  id: string;
  title: string;
  body: string;
  videoUrl: string | null;
  durationSeconds: number | null;
};

export const lessonIdSchema = z.uuid({ version: undefined }).or(z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/));

export type Video = { kind: "embed" | "file"; src: string };

/** Turn a stored video URL into something safe to render: an allow-listed embed or a direct https file. */
export function parseVideo(raw: string | null | undefined): Video | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const id = (v: string | undefined | null) => (v && /^[\w-]+$/.test(v) ? v : null);

  let youtubeId: string | null = null;
  if (host === "youtu.be") youtubeId = id(parts[0]);
  else if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "m.youtube.com") {
    youtubeId = parts[0] === "embed" ? id(parts[1]) : parts[0] === "watch" ? id(url.searchParams.get("v")) : null;
  }
  if (youtubeId) return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${youtubeId}` };

  if (host === "vimeo.com" && id(parts[0])) return { kind: "embed", src: `https://player.vimeo.com/video/${parts[0]}` };
  if (host === "player.vimeo.com" && parts[0] === "video" && id(parts[1])) {
    return { kind: "embed", src: `https://player.vimeo.com/video/${parts[1]}` };
  }
  if (host === "loom.com" && (parts[0] === "share" || parts[0] === "embed") && id(parts[1])) {
    return { kind: "embed", src: `https://www.loom.com/embed/${parts[1]}` };
  }
  if (/\.(mp4|webm)$/i.test(url.pathname)) return { kind: "file", src: url.toString() };
  return null;
}

export function formatDuration(seconds: number | null | undefined): string | null {
  if (seconds == null) return null;
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${mins % 60} min`;
}
