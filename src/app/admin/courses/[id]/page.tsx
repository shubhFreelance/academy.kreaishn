import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/card-skeleton";
import { AdminShell, Panel } from "@/features/admin/components/admin-shell";
import { AdminForm, Field, inputClass } from "@/features/admin/components/admin-form";
import { MaterialUpload, ThumbnailUpload } from "@/features/admin/components/uploads";
import { getAdminCourse } from "@/features/admin/server/queries";
import {
  deleteCourse,
  deleteLesson,
  deleteMaterial,
  deleteSession,
  saveCourse,
  saveLesson,
  saveSession,
  saveSessionLink,
} from "@/features/admin/server/actions";
import { isoToIstInput, paiseToRupees, UUID_RE } from "@/features/admin/schema";
import { formatINR, formatSessionTime } from "@/features/booking/schema";

export const metadata: Metadata = { title: "Edit course · Admin", robots: { index: false } };

type Course = NonNullable<Awaited<ReturnType<typeof getAdminCourse>>>;

function LessonFields({ courseId, lesson }: { courseId: string; lesson?: Course["lessons"][number] }) {
  return (
    <>
      {lesson && <input type="hidden" name="id" value={lesson.id} />}
      <input type="hidden" name="courseId" value={courseId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_8rem]">
        <Field label="Title"><input name="title" required defaultValue={lesson?.title} className={inputClass} /></Field>
        <Field label="Position"><input name="position" type="number" min={0} required defaultValue={lesson?.position ?? ""} className={inputClass} /></Field>
        <Field label="Minutes"><input name="durationMinutes" type="number" min={0} defaultValue={lesson?.duration_seconds != null ? Math.round(lesson.duration_seconds / 60) : ""} className={inputClass} /></Field>
      </div>
      <Field label="Video URL" hint="YouTube, Vimeo, Loom, or an https .mp4/.webm"><input name="videoUrl" type="url" defaultValue={lesson?.video_url ?? ""} className={inputClass} /></Field>
      <Field label="Notes"><textarea name="body" rows={3} defaultValue={lesson?.body} className={inputClass} /></Field>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="isPreview" defaultChecked={lesson?.is_preview} className="size-4 accent-[#1f6bff]" /> Free preview
      </label>
    </>
  );
}

function SessionFields({ courseId, session }: { courseId: string; session?: Course["class_sessions"][number] }) {
  return (
    <>
      {session && <input type="hidden" name="id" value={session.id} />}
      <input type="hidden" name="courseId" value={courseId} />
      <Field label="Title"><input name="title" required defaultValue={session?.title} className={inputClass} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Starts (IST)"><input name="startsAt" type="datetime-local" required defaultValue={session ? isoToIstInput(session.starts_at) : ""} className={inputClass} /></Field>
        <Field label="Ends (IST)"><input name="endsAt" type="datetime-local" required defaultValue={session ? isoToIstInput(session.ends_at) : ""} className={inputClass} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Capacity"><input name="capacity" type="number" min={1} required defaultValue={session?.capacity ?? ""} className={inputClass} /></Field>
        <Field label="Price (₹)" hint="0 for a free session"><input name="price" inputMode="decimal" required defaultValue={session ? paiseToRupees(session.price_paise) : ""} className={inputClass} /></Field>
        <Field label="Status">
          <select name="status" defaultValue={session?.status ?? "scheduled"} className={inputClass}>
            <option value="scheduled">Scheduled</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </Field>
      </div>
    </>
  );
}

async function CourseEditor({ params }: Pick<PageProps<"/admin/courses/[id]">, "params">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const course = await getAdminCourse(id);
  if (!course) notFound();

  return (
    <AdminShell title={course.title} crumbs={[{ href: `/admin/courses/${course.id}`, label: course.title }]}>
      <div className="flex flex-wrap gap-3 text-xs">
        {course.status === "published" && (
          <Link href={`/courses/${course.slug}`} className="btn-ghost px-4 py-2 text-xs">View public page</Link>
        )}
      </div>

      <Panel title="Course details" id="details">
        <AdminForm action={saveCourse} name="Course details" submitLabel="Save course">
          <input type="hidden" name="id" value={course.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title"><input name="title" required defaultValue={course.title} className={inputClass} /></Field>
            <Field label="Slug"><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={course.slug} className={inputClass} /></Field>
          </div>
          <Field label="Summary"><input name="summary" defaultValue={course.summary} className={inputClass} /></Field>
          <Field label="Description"><textarea name="description" rows={4} defaultValue={course.description} className={inputClass} /></Field>
          <div className="flex flex-wrap items-end gap-6">
            <Field label="Status">
              <select name="status" defaultValue={course.status} className={inputClass}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 pb-2.5 text-xs text-muted">
              <input type="checkbox" name="isFree" defaultChecked={course.is_free} className="size-4 accent-[#1f6bff]" /> Free course (all lessons open)
            </label>
          </div>
        </AdminForm>
      </Panel>

      <Panel title="Thumbnail" id="thumbnail">
        <div className="grid gap-5 sm:grid-cols-[16rem_1fr] sm:items-center">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-bg/60">
            {course.thumbnailUrl ? (
              <Image src={course.thumbnailUrl} alt="" fill unoptimized className="object-cover" />
            ) : (
              <span className="grid size-full place-items-center text-xs text-muted">No thumbnail</span>
            )}
          </div>
          <ThumbnailUpload courseId={course.id} />
        </div>
      </Panel>

      <Panel title="Lessons" id="lessons">
        {course.lessons.length > 0 && (
          <ul aria-label="Lessons" className="mb-6 flex flex-col gap-2">
            {course.lessons.map((l) => (
              <li key={l.id} className="rounded-2xl border border-line/60 p-4">
                <details>
                  <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                    <span><span className="mr-2 text-muted">{l.position}.</span>{l.title}</span>
                    {l.is_preview && <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] text-accent-2">Preview</span>}
                  </summary>
                  <div className="mt-4 flex flex-col gap-4">
                    <AdminForm action={saveLesson} name={`Edit lesson ${l.title}`} submitLabel="Save lesson">
                      <LessonFields courseId={course.id} lesson={l} />
                    </AdminForm>
                    <AdminForm action={deleteLesson} name={`Delete lesson ${l.title}`} submitLabel="Delete lesson" danger>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="courseId" value={course.id} />
                    </AdminForm>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        <h3 className="mb-3 text-sm text-fg">Add a lesson</h3>
        <AdminForm action={saveLesson} name="New lesson" submitLabel="Add lesson" resetOnSave>
          <LessonFields courseId={course.id} />
        </AdminForm>
      </Panel>

      <Panel title="Live sessions" id="sessions">
        {course.class_sessions.length > 0 && (
          <ul aria-label="Sessions" className="mb-6 flex flex-col gap-3">
            {course.class_sessions.map((s) => (
              <li key={s.id} className="rounded-2xl border border-line/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-fg">
                      {s.title}
                      {s.status === "cancelled" && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] text-red-300">Cancelled</span>}
                    </p>
                    <p className="text-xs text-muted">
                      {formatSessionTime(s.starts_at, s.ends_at)} · {formatINR(s.price_paise)} · {s.seats_booked}/{s.capacity} seats
                    </p>
                  </div>
                  <Link href={`/admin/sessions/${s.id}`} className="btn-ghost px-4 py-1.5 text-xs">Bookings</Link>
                </div>
                <AdminForm action={saveSessionLink} name={`Meet link for ${s.title}`} submitLabel="Save link" className="mt-4">
                  <input type="hidden" name="sessionId" value={s.id} />
                  <input type="hidden" name="courseId" value={course.id} />
                  <Field label="Meet link" hint="Only confirmed attendees can see this">
                    <input name="meetUrl" type="url" placeholder="https://meet.google.com/…" defaultValue={s.session_links?.meet_url ?? ""} className={inputClass} />
                  </Field>
                </AdminForm>
                <details className="mt-4">
                  <summary className="cursor-pointer text-xs text-muted hover:text-fg">Edit session</summary>
                  <div className="mt-4 flex flex-col gap-4">
                    <AdminForm action={saveSession} name={`Edit session ${s.title}`} submitLabel="Save session">
                      <SessionFields courseId={course.id} session={s} />
                    </AdminForm>
                    <AdminForm action={deleteSession} name={`Delete session ${s.title}`} submitLabel="Delete session" danger>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="courseId" value={course.id} />
                    </AdminForm>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        <h3 className="mb-3 text-sm text-fg">Add a session</h3>
        <AdminForm action={saveSession} name="New session" submitLabel="Add session" resetOnSave>
          <SessionFields courseId={course.id} />
        </AdminForm>
      </Panel>

      <Panel title="Materials" id="materials">
        {course.course_materials.length > 0 && (
          <ul aria-label="Materials" className="mb-6 flex flex-col gap-2">
            {course.course_materials.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line/60 px-4 py-3 text-sm">
                <span>{m.title} <span className="text-xs text-faint">{m.file_path.split("/").pop()}</span></span>
                <AdminForm action={deleteMaterial} name={`Delete material ${m.title}`} submitLabel="Delete" danger>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="courseId" value={course.id} />
                </AdminForm>
              </li>
            ))}
          </ul>
        )}
        <MaterialUpload courseId={course.id} />
      </Panel>

      <Panel title="Danger zone" id="danger">
        <p className="mb-4 text-sm text-muted">Deleting removes the course, its lessons, sessions and files. Courses with bookings can&apos;t be deleted.</p>
        <AdminForm action={deleteCourse} name="Delete course" submitLabel="Delete course" danger>
          <input type="hidden" name="id" value={course.id} />
        </AdminForm>
      </Panel>
    </AdminShell>
  );
}

export default function AdminCoursePage({ params }: PageProps<"/admin/courses/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-6xl px-5 pt-24 sm:px-8"><CardSkeleton lines={6} className="h-96" /></div>}>
      <CourseEditor params={params} />
    </Suspense>
  );
}
