// Decorative animated "AI core": glowing chip, counter-rotating orbit rings, pulses travelling
// along circuit traces, and floating glass chips. Pure CSS/SVG, so it costs no JS.

// Each trace leaves the chip at the centre (260,260) and ends at [x, y].
const TRACES: { d: string; end: [number, number] }[] = [
  { d: "M260 260 H120 V140 H40", end: [40, 140] },
  { d: "M260 260 H400 V120 H480", end: [480, 120] },
  { d: "M260 260 V420 H150 V480", end: [150, 480] },
  { d: "M260 260 V60 H330", end: [330, 60] },
  { d: "M260 260 H420 V380 H490", end: [490, 380] },
  { d: "M260 260 H90 V360 H30", end: [30, 360] },
];

function FloatChip({
  className,
  delay,
  title,
  sub,
  icon,
}: {
  className: string;
  delay: string;
  title: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div
      className={`glass sheen absolute flex items-center gap-3 rounded-2xl px-3.5 py-2.5 ${className}`}
      style={{ animation: `float-y 6s ease-in-out ${delay} infinite` }}
    >
      <span className="grid size-8 place-items-center rounded-xl bg-accent/20 text-accent-2">{icon}</span>
      <span className="leading-tight">
        <span className="block text-[12px] text-fg">{title}</span>
        <span className="block text-[10px] text-muted">{sub}</span>
      </span>
    </div>
  );
}

export function AiCore() {
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[520px]">
      {/* circuit traces with travelling light */}
      <svg viewBox="0 0 520 520" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="trace-glow" x1="0" x2="1">
            <stop offset="0" stopColor="#79b2ff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#79b2ff" />
            <stop offset="1" stopColor="#79b2ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {TRACES.map(({ d }, i) => (
          <g key={d}>
            <path d={d} fill="none" stroke="rgb(61 139 255 / 0.18)" strokeWidth="1.2" />
            <path
              d={d}
              fill="none"
              stroke="#5c9dff"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="26 194"
              style={{ animation: `trace ${3.2 + i * 0.45}s linear ${i * 0.6}s infinite` }}
            />
          </g>
        ))}
        {TRACES.map(({ d, end: [x, y] }) => (
          <circle key={`dot-${d}`} cx={x} cy={y} r="3.5" fill="#3d8bff" opacity="0.8" />
        ))}
      </svg>

      {/* orbit rings */}
      <div className="absolute inset-[16%] rounded-full border border-dashed border-accent-2/25" style={{ animation: "spin-slow 60s linear infinite" }}>
        <span className="absolute -top-1 left-1/2 size-2 rounded-full bg-accent-2 shadow-[0_0_12px_#3d8bff]" />
      </div>
      <div className="absolute inset-[27%] rounded-full border border-accent-2/20" style={{ animation: "spin-slow 38s linear infinite reverse" }}>
        <span className="absolute top-1/2 -right-1 size-1.5 rounded-full bg-fg shadow-[0_0_10px_#fff]" />
      </div>
      <div className="absolute inset-[6%] rounded-full border border-line/40" />

      {/* chip */}
      <div className="absolute inset-0 grid place-items-center">
        <div
          className="relative grid size-[30%] place-items-center rounded-[22%] border border-accent-2/60 bg-[radial-gradient(circle_at_30%_25%,#2f6bff,#0d1f6b_70%)]"
          style={{ animation: "pulse-glow 4s ease-in-out infinite" }}
        >
          <div className="absolute inset-[10%] rounded-[18%] border border-white/15 bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.05)_0_1px,transparent_1px_10px)]" />
          <span className="relative text-[clamp(1.75rem,4vw,2.75rem)] font-medium tracking-tight text-white drop-shadow-[0_0_18px_rgb(121_178_255/0.9)]">
            AI
          </span>
        </div>
      </div>

      <FloatChip
        className="left-0 top-[12%]"
        delay="0s"
        title="Live classes"
        sub="Small cohorts, real builds"
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="5" width="13" height="14" rx="2" />
            <path d="m16 10 5-3v10l-5-3" />
          </svg>
        }
      />
      <FloatChip
        className="right-0 top-[58%]"
        delay="1.5s"
        title="Free lessons"
        sub="Start without paying"
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 5h11a5 5 0 0 1 5 5v9H9a5 5 0 0 1-5-5z" />
            <path d="M8 10h8M8 14h5" />
          </svg>
        }
      />
      <FloatChip
        className="bottom-[4%] left-[8%]"
        delay="3s"
        title="Meet link in your inbox"
        sub="Right after you book"
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 6h16v12H4z" />
            <path d="m4 7 8 6 8-6" />
          </svg>
        }
      />
    </div>
  );
}
