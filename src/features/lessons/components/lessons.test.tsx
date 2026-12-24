import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LessonList } from "./lesson-list";
import { LessonPlayer } from "./lesson-player";

const lessons = [
  { id: "11111111-1111-4111-8111-111111111111", title: "What is an LLM?", position: 0, isPreview: true, durationSeconds: 600 },
  { id: "22222222-2222-4222-8222-222222222222", title: "Prompting", position: 1, isPreview: false, durationSeconds: null },
];

describe("LessonList", () => {
  it("links each lesson and marks the current one", () => {
    render(<LessonList slug="ai-foundations" lessons={lessons} currentId={lessons[1].id} lockedCount={0} isFree={false} />);
    const current = screen.getByRole("link", { name: /prompting/i });
    expect(current).toHaveAttribute("href", `/courses/ai-foundations?lesson=${lessons[1].id}#player`);
    expect(current).toHaveAttribute("aria-current", "true");
    expect(screen.getByText("Preview")).toBeInTheDocument();
    expect(screen.getByText("10 min")).toBeInTheDocument();
  });

  it("tells visitors how many lessons booking unlocks", () => {
    render(<LessonList slug="paid" lessons={lessons.slice(0, 1)} currentId={null} lockedCount={2} isFree={false} />);
    expect(screen.getByText(/2 more lessons unlock/i)).toBeInTheDocument();
  });
});

describe("LessonPlayer", () => {
  it("embeds an allowed video with an accessible title", () => {
    render(
      <LessonPlayer
        lesson={{ id: "x", title: "What is an LLM?", body: "Tokens.", videoUrl: "https://youtu.be/abc123", durationSeconds: 600 }}
      />,
    );
    expect(screen.getByTitle("What is an LLM?")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/abc123");
    expect(screen.getByRole("heading", { name: "What is an LLM?" })).toBeInTheDocument();
    expect(screen.getByText("Tokens.")).toBeInTheDocument();
  });

  it("never renders an iframe for a disallowed URL", () => {
    const { container } = render(
      <LessonPlayer lesson={{ id: "x", title: "T", body: "", videoUrl: "javascript:alert(1)", durationSeconds: null }} />,
    );
    expect(container.querySelector("iframe, video")).toBeNull();
  });
});
