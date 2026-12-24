import { z } from "zod";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const uuid = z.string().regex(UUID_RE);

/** "999" / "999.5" / "999.50" rupees -> integer paise, using string maths only (no floats). */
export function rupeesToPaise(input: string): number | null {
  const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export function paiseToRupees(paise: number): string {
  const rem = paise % 100;
  return `${Math.trunc(paise / 100)}${rem ? `.${String(rem).padStart(2, "0")}` : ""}`;
}

/** datetime-local value typed by an admin in India -> ISO UTC. */
export function istInputToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const d = new Date(`${local}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function isoToIstInput(iso: string): string {
  return new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(0, 16);
}

/** RFC 4180 CSV; cells starting with = + - @ are prefixed with ' so spreadsheets don't run them. */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean());
const optionalId = z.preprocess((v) => (v === "" || v == null ? undefined : v), uuid.optional());

export const courseFormSchema = z.object({
  id: optionalId,
  title: z.string().trim().min(1, "Title is required").max(200),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers and dashes").max(120),
  summary: z.string().trim().max(500).default(""),
  description: z.string().trim().max(10_000).default(""),
  isFree: checkbox,
  status: z.enum(["draft", "published"]),
});

export const lessonFormSchema = z.object({
  id: optionalId,
  courseId: uuid,
  title: z.string().trim().min(1, "Title is required").max(200),
  position: z.coerce.number().int().min(0).max(10_000),
  body: z.string().max(20_000).default(""),
  videoUrl: z.preprocess((v) => (v === "" ? null : v), z.string().url().startsWith("https://").nullable().default(null)),
  durationMinutes: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(0).max(1_000).nullable()),
  isPreview: checkbox,
});

export const sessionFormSchema = z.object({
  id: optionalId,
  courseId: uuid,
  title: z.string().trim().min(1, "Title is required").max(200),
  startsAt: z.string(),
  endsAt: z.string(),
  capacity: z.coerce.number().int().min(1).max(10_000),
  price: z.string(),
  status: z.enum(["scheduled", "cancelled"]).default("scheduled"),
});

export type AdminFormState = { status: "saved"; id?: string; message?: string } | { status: "error"; message: string } | undefined;
