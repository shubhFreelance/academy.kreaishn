import Link from "next/link";

const SEAT_ROWS = 4;
const SEAT_COLS = 8;
const TRACKS = ["Prompting", "AI agents", "RAG", "Automation", "Vision", "Coding with AI"];
export const LEVELS = ["Foundations", "Prompting", "Building agents", "Automation", "Shipping to production"];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-medium text-accent-2">{children}</p>;
}

function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** "How we teach": three glass bento cards, each with a small looping visual. */
export function Program() {
  return (
    <section id="program" aria-labelledby="program-title" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 py-24 sm:px-8">
      <div className="text-center" data-up>
        <Eyebrow>How we teach</Eyebrow>
        <h2 id="program-title" className="mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] font-light leading-tight tracking-[-0.03em]">
          Learn AI by building
          <br />
          things that work
        </h2>
      </div>

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {/* Live classes: seats filling in */}
        <article data-up className="glass sheen flex flex-col rounded-3xl p-6">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">Seats this week</span>
            <span className="text-accent-2">Small groups</span>
          </div>
          <div aria-hidden className="mt-6 grid justify-items-center gap-y-3" style={{ gridTemplateColumns: `repeat(${SEAT_COLS}, minmax(0, 1fr))` }}>
            {Array.from({ length: SEAT_ROWS * SEAT_COLS }, (_, i) => (
              <span
                key={i}
                className="size-3.5 rounded-full"
                style={{ animation: `seat-fill 6s ease-in-out ${(i % 13) * 0.18 + Math.floor(i / SEAT_COLS) * 0.3}s infinite` }}
              />
            ))}
          </div>
          <h3 className="mt-8 text-xl font-light leading-snug">
            Live, small-group
            <br />
            classes
          </h3>
          <p className="mt-2 text-sm text-muted">Book a seat, get the meet link by email, build alongside an instructor.</p>
        </article>

        {/* Tracks: floating chips */}
        <article data-up className="glass sheen flex flex-col rounded-3xl p-6 text-center">
          <h3 className="text-xl font-normal uppercase tracking-[0.06em]">Focused AI tracks</h3>
          <p className="mx-auto mt-2 max-w-[16rem] text-sm text-muted">
            Practical skills you can use at work the same week.
          </p>
          <ul className="mt-6 flex flex-1 flex-wrap content-center justify-center gap-2">
            {TRACKS.map((t, i) => (
              <li
                key={t}
                className="rounded-full border border-line bg-surface-2/70 px-3 py-1.5 text-xs text-fg/90"
                style={{ animation: `float-y ${4 + (i % 3)}s ease-in-out ${i * 0.4}s infinite` }}
              >
                {t}
              </li>
            ))}
          </ul>
        </article>

        {/* Projects: glowing chip */}
        <article data-up className="glass sheen flex flex-col overflow-hidden rounded-3xl">
          <div className="p-6 pb-0">
            <h3 className="text-xl font-light leading-snug">Build real projects</h3>
            <p className="mt-2 text-sm text-muted">Every course ends with something you built and can show.</p>
          </div>
          <div aria-hidden className="relative mx-6 mt-6 grid h-36 place-items-center overflow-hidden rounded-2xl border border-line/70 bg-[radial-gradient(circle_at_50%_50%,rgb(31_107_255/0.45),transparent_65%),#060b1d]">
            <div className="grid-lines absolute inset-0" />
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="absolute size-16 rounded-2xl border border-accent-2/50"
                style={{ animation: `ripple 3.6s ease-out ${i * 1.2}s infinite` }}
              />
            ))}
            <span
              className="relative grid size-14 place-items-center rounded-2xl border border-accent-2/70 bg-[radial-gradient(circle_at_30%_25%,#2f6bff,#0d1f6b_70%)] text-sm font-medium text-white"
              style={{ animation: "pulse-glow 4s ease-in-out infinite" }}
            >
              AI
            </span>
          </div>
          <Link href="/courses" className="mt-auto flex items-center justify-between border-t border-line/60 px-6 py-4 text-sm text-muted transition hover:text-fg">
            Start with a free course
            <Arrow />
          </Link>
        </article>
      </div>
    </section>
  );
}

/** Learning path: pinned on desktop while the levels light up one by one (see LandingMotion). */
export function LearningPath() {
  return (
    <section id="path" data-path aria-labelledby="path-title" className="relative flex min-h-[100svh] items-center overflow-hidden">
      <div aria-hidden className="glow absolute inset-0 opacity-70" />
      <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:items-center">
        <div data-up>
          <Eyebrow>Learning path</Eyebrow>
          <h2 id="path-title" className="mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] font-light leading-tight tracking-[-0.03em]">
            Smart learning for
            <br />a smarter future
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
            Start with the fundamentals, then climb one level at a time. Each step is practical, hands-on and built
            around a project.
          </p>
          <Link href="/courses" className="btn mt-8">
            See the courses <Arrow />
          </Link>
        </div>

        <div className="relative flex gap-8">
          <div aria-hidden className="relative w-px shrink-0 bg-line/60">
            <span data-path-bar className="absolute inset-0 origin-top scale-y-0 bg-accent-2 shadow-[0_0_12px_#3d8bff]" />
          </div>
          <ol className="flex flex-col gap-3">
            {LEVELS.map((l, i) => (
              <li
                key={l}
                data-level
                data-active={i === 0 ? "true" : "false"}
                className="level text-[clamp(1.6rem,3.2vw,2.6rem)] font-light leading-tight tracking-[-0.02em]"
              >
                {l}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { n: "01", title: "Sign in free", body: "Google or a magic link. No password, no card." },
  { n: "02", title: "Pick a course", body: "Start with free lessons or book a seat in a live class." },
  { n: "03", title: "Join live and build", body: "Your meet link arrives by email. Show up and ship." },
];

export function Steps() {
  return (
    <section aria-labelledby="steps-title" className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <div data-up className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Getting started</Eyebrow>
          <h2 id="steps-title" className="mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] font-light leading-tight tracking-[-0.03em]">
            Three steps to your first build
          </h2>
        </div>
        <Link href="/login" className="btn-ghost">
          Create your account <Arrow />
        </Link>
      </div>
      <ol className="relative mt-12 grid gap-5 md:grid-cols-3">
        <span aria-hidden className="absolute left-0 right-0 top-[38px] hidden h-px overflow-hidden bg-line/60 md:block">
          <span className="absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-accent-2 to-transparent" style={{ animation: "slide-x 4s linear infinite" }} />
        </span>
        {STEPS.map((s) => (
          <li key={s.n} data-up className="glass sheen relative rounded-3xl p-6">
            <span className="pill">Step {s.n}</span>
            <h3 className="mt-5 text-lg font-light">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Call-to-action band over animated circuit traces. */
export function CtaBand() {
  const traces = ["M0 60 H180 V20 H360", "M0 140 H120 V100 H300 V160 H520", "M1200 40 H1000 V90 H820", "M1200 150 H960 V110 H760"];
  return (
    <section aria-labelledby="cta-title" className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div data-up className="glass relative isolate overflow-hidden rounded-[2rem] px-6 py-16 sm:px-12">
        <svg
          aria-hidden
          viewBox="0 0 1200 200"
          preserveAspectRatio="none"
          className="absolute inset-0 -z-10 size-full opacity-70 [mask-image:linear-gradient(90deg,transparent_0%,transparent_45%,#000_75%)]"
        >
          {traces.map((d, i) => (
            <g key={d}>
              <path d={d} fill="none" stroke="rgb(61 139 255 / 0.2)" strokeWidth="1.5" />
              <path
                d={d}
                fill="none"
                stroke="#5c9dff"
                strokeWidth="2"
                strokeDasharray="30 190"
                style={{ animation: `trace ${3 + i * 0.6}s linear ${i * 0.5}s infinite` }}
              />
            </g>
          ))}
        </svg>
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(40rem_16rem_at_70%_50%,rgb(31_107_255/0.35),transparent_70%)]" />
        <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
          <h2 id="cta-title" className="text-[clamp(1.9rem,3.8vw,3rem)] font-light leading-tight tracking-[-0.03em]">
            Take the first step
            <br />
            <span className="text-gradient">into the future</span>
          </h2>
          <div className="flex flex-col items-start gap-4 md:items-end md:text-right">
            <p className="max-w-sm text-sm text-muted">
              Start with a free course today. Book a live class when you want an instructor in the room.
            </p>
            <Link href="/login" className="btn px-6 py-3">
              Get started free <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Questions() {
  return (
    <section aria-labelledby="questions-title" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <div data-up className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <h2 id="questions-title" className="text-[clamp(1.6rem,3vw,2.25rem)] font-light leading-tight tracking-[-0.02em]">
          Do you have any
          <br />
          questions?
        </h2>
        <div className="glass flex w-full max-w-md items-center justify-between gap-3 rounded-full p-1.5 pl-5">
          <span className="truncate text-sm text-muted">academy@kreaishn.com</span>
          <a href="mailto:academy@kreaishn.com" className="btn shrink-0 px-5 py-2 text-xs">
            Email us
          </a>
        </div>
      </div>
    </section>
  );
}
