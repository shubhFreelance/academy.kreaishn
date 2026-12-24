import Link from "next/link";
import { ParticleField } from "./particle-field";

const PILLS = ["Learn AI", "Live classes", "Free lessons", "Build real projects"];

function TopicCard({
  title,
  tag,
  className,
  reverse = false,
  children,
}: {
  title: string;
  tag: string;
  className: string;
  /** Put the title on the right (for the right-hand card, whose left edge sits under the centre card). */
  reverse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`glass sheen absolute flex h-[150px] w-[190px] flex-col justify-between rounded-2xl p-3.5 transition duration-500 ease-out sm:h-[170px] sm:w-[220px] ${className}`}
    >
      <div className="relative flex-1 overflow-hidden rounded-xl border border-line/60 bg-bg/60">{children}</div>
      <div className={`mt-2.5 flex items-center justify-between ${reverse ? "flex-row-reverse" : ""}`}>
        <span className="text-[13px] text-fg">{title}</span>
        <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] text-accent-2">{tag}</span>
      </div>
    </div>
  );
}

/** Three fanned glass cards, each with a tiny live visual. Spread apart on hover. */
function TopicStack() {
  return (
    <div aria-hidden className="group relative mx-auto h-[190px] w-full max-w-[520px] scale-[0.7] sm:h-[220px] sm:scale-100">
      <TopicCard
        title="Prompting"
        tag="Free"
        className="left-1/2 top-3 -translate-x-[122%] translate-y-3 -rotate-[10deg] group-hover:-translate-x-[135%] group-hover:-rotate-[14deg]"
      >
        <div className="flex h-full flex-col justify-center gap-2 px-3">
          {[78, 92, 60, 84].map((wd, i) => (
            <span
              key={i}
              className="h-1.5 rounded-full bg-gradient-to-r from-accent-2/80 to-accent/20"
              style={{ width: `${wd}%`, animation: `type-line 3.2s ease-in-out ${i * 0.35}s infinite` }}
            />
          ))}
          <span className="h-3 w-1 rounded-sm bg-accent-2" style={{ animation: "blink 1s steps(1) infinite" }} />
        </div>
      </TopicCard>

      <TopicCard
        title="Automation"
        tag="Live"
        reverse
        className="left-1/2 top-3 translate-x-[22%] translate-y-3 rotate-[10deg] group-hover:translate-x-[35%] group-hover:rotate-[14deg]"
      >
        <svg viewBox="0 0 200 100" className="size-full">
          <path d="M30 50 H85 M115 50 H170 M100 20 V35 M100 65 V80" stroke="rgb(61 139 255 / 0.35)" strokeWidth="2" fill="none" />
          <path
            d="M30 50 H170"
            stroke="#79b2ff"
            strokeWidth="2"
            fill="none"
            strokeDasharray="18 200"
            style={{ animation: "trace 2.4s linear infinite" }}
          />
          {[
            [30, 50],
            [170, 50],
            [100, 20],
            [100, 80],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill="#0f1a36" stroke="#3d8bff" strokeWidth="2" />
          ))}
          <rect x="85" y="35" width="30" height="30" rx="8" fill="#1f6bff" style={{ animation: "pulse-soft 2.4s ease-in-out infinite" }} />
        </svg>
      </TopicCard>

      <TopicCard
        title="AI Agents"
        tag="Live"
        className="left-1/2 top-0 z-10 -translate-x-1/2 !bg-surface/95 group-hover:-translate-y-3"
      >
        <div className="absolute inset-0 grid place-items-center">
          <div className="absolute size-24 rounded-full border border-dashed border-accent-2/40" style={{ animation: "spin-slow 14s linear infinite" }}>
            <span className="absolute -top-1 left-1/2 size-2 rounded-full bg-accent-2 shadow-[0_0_10px_#3d8bff]" />
          </div>
          <div className="absolute size-14 rounded-full border border-accent-2/30" style={{ animation: "spin-slow 9s linear infinite reverse" }}>
            <span className="absolute -right-1 top-1/2 size-1.5 rounded-full bg-white" />
          </div>
          <span
            className="relative grid size-10 place-items-center rounded-xl border border-accent-2/70 bg-[radial-gradient(circle_at_30%_25%,#2f6bff,#0d1f6b_70%)] text-xs font-medium text-white"
            style={{ animation: "pulse-glow 4s ease-in-out infinite" }}
          >
            AI
          </span>
        </div>
      </TopicCard>
    </div>
  );
}

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="glow absolute inset-0" />
        <div className="grid-lines absolute inset-0 opacity-70" />
        <ParticleField className="absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg" />
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center px-5 pb-12 pt-24 text-center sm:px-8 sm:pt-28">
        <ul data-hero aria-label="What you get" className="flex flex-wrap justify-center gap-2">
          {PILLS.map((p) => (
            <li key={p} className="pill backdrop-blur">
              <span className="pill-dot" aria-hidden />
              {p}
            </li>
          ))}
        </ul>

        <h1
          id="hero-title"
          data-hero
          className="mt-7 text-[clamp(2.6rem,7.2vw,6rem)] font-light leading-[1.02] tracking-[-0.04em]"
        >
          <span aria-hidden className="mr-[0.12em] font-extralight text-accent-2/80">/</span>
          AI skills for{" "}
          <span className="relative inline-block">
            <span
              data-hero-mark
              aria-hidden
              className="absolute inset-x-0 inset-y-[0.1em] -z-10 origin-left border-l-2 border-accent-2 bg-accent/20"
            />
            <span className="text-gradient">every</span>
          </span>{" "}
          <span className="text-gradient">builder</span>
        </h1>

        <p data-hero className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
          Free lessons to start, live small-group classes to go deeper. Learn prompting, agents and automation by
          shipping real projects.
        </p>

        <div data-hero className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/courses" className="btn px-6 py-3">
            Explore courses
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
          <Link href="/login" className="btn-ghost px-6 py-3">
            Start learning free
          </Link>
        </div>

        <div data-hero className="mt-12 w-full">
          <TopicStack />
        </div>

        <div data-hero className="mt-auto flex w-full items-end justify-between pt-10 text-left">
          <a href="#program" className="group flex items-center gap-3 text-[11px] leading-tight text-muted">
            <span className="grid size-11 place-items-center rounded-full border border-line transition group-hover:border-accent-2">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
                style={{ animation: "float-y 2.4s ease-in-out infinite" }}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
            Scroll
            <br />
            down
          </a>
          <p className="hidden max-w-[12rem] text-right text-[11px] leading-snug text-muted sm:block">
            Take the first step. Your first lesson is free.
          </p>
        </div>
      </div>
    </section>
  );
}
