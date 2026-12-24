// Generated cover art for courses without a thumbnail: deterministic per slug.
function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function CourseArt({ slug, title }: { slug: string; title: string }) {
  const h = hash(slug);
  const angle = h % 360;
  const x = 20 + (h % 60);
  const initials = title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div
      aria-hidden
      className="relative size-full overflow-hidden"
      style={{
        background: `radial-gradient(circle at ${x}% 30%, rgb(47 107 255 / 0.85), transparent 55%), linear-gradient(${angle}deg, #0a1640, #050a1c)`,
      }}
    >
      <div className="grid-lines absolute inset-0 opacity-70" />
      <div className="absolute inset-0 grid place-items-center">
        <span
          className="grid size-16 place-items-center rounded-2xl border border-accent-2/60 bg-accent/20 text-xl font-medium text-white backdrop-blur"
          style={{ animation: "pulse-glow 5s ease-in-out infinite" }}
        >
          {initials}
        </span>
      </div>
    </div>
  );
}
