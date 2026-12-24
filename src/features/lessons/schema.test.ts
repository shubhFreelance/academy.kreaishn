import { describe, expect, it } from "vitest";
import { formatDuration, parseVideo } from "./schema";

describe("parseVideo", () => {
  it.each([
    ["https://www.youtube.com/embed/abc123", "https://www.youtube-nocookie.com/embed/abc123"],
    ["https://www.youtube.com/watch?v=abc123", "https://www.youtube-nocookie.com/embed/abc123"],
    ["https://youtu.be/abc123", "https://www.youtube-nocookie.com/embed/abc123"],
    ["https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"],
    ["https://player.vimeo.com/video/76979871", "https://player.vimeo.com/video/76979871"],
    ["https://www.loom.com/share/0123abcd", "https://www.loom.com/embed/0123abcd"],
  ])("embeds %s", (url, src) => {
    expect(parseVideo(url)).toEqual({ kind: "embed", src });
  });

  it("plays direct https video files natively", () => {
    expect(parseVideo("https://cdn.example.com/lesson.mp4")).toEqual({
      kind: "file",
      src: "https://cdn.example.com/lesson.mp4",
    });
  });

  it.each([null, "", "javascript:alert(1)", "http://www.youtube.com/embed/abc", "https://evil.com/embed", "not a url"])(
    "rejects %s",
    (url) => {
      expect(parseVideo(url)).toBeNull();
    },
  );
});

describe("formatDuration", () => {
  it.each([
    [null, null],
    [45, "1 min"],
    [600, "10 min"],
    [3900, "1 h 5 min"],
  ])("%s -> %s", (s, out) => {
    expect(formatDuration(s)).toBe(out);
  });
});
