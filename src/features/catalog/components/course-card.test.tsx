import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CourseCard } from "./course-card";

const base = {
  id: "c1",
  slug: "ai-foundations",
  title: "AI Foundations",
  summary: "Understand modern AI.",
  isFree: true,
  thumbnailUrl: null,
};

describe("CourseCard", () => {
  it("links to the course page and is named by its title", () => {
    render(<CourseCard course={base} />);
    expect(screen.getByRole("link", { name: /ai foundations/i })).toHaveAttribute("href", "/courses/ai-foundations");
    expect(screen.getByText("Free")).toBeInTheDocument();
  });

  it("labels paid courses as live cohorts and shows the thumbnail", () => {
    const { container } = render(<CourseCard course={{ ...base, isFree: false, thumbnailUrl: "https://cdn.test/t.png" }} />);
    expect(screen.getByText(/live cohort/i)).toBeInTheDocument();
    // Decorative: the link is already named by the title.
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });
});
