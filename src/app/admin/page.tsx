import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/card-skeleton";
import { AdminShell, Panel } from "@/features/admin/components/admin-shell";
import { AdminForm, Field, inputClass } from "@/features/admin/components/admin-form";
import { listAdminCourses } from "@/features/admin/server/queries";
import { saveCourse } from "@/features/admin/server/actions";

export const metadata: Metadata = { title: "Admin · Kreaishn Academy", robots: { index: false } };

async function CourseTable({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const { after } = await searchParams;
  const { courses, nextCursor } = await listAdminCourses(typeof after === "string" ? after : null);
  if (courses.length === 0) return <p className="text-sm text-muted">No courses yet. Create the first one below.</p>;
  return (
    <>
      <ul aria-label="Courses" className="flex flex-col divide-y divide-line/50">
        {courses.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-4 py-3">
            <div>
              <Link href={`/admin/courses/${c.id}`} className="text-fg hover:text-accent-2">{c.title}</Link>
              <p className="text-xs text-muted">/{c.slug}</p>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              {c.is_free && <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-emerald-300">Free</span>}
              <span className={`rounded-full px-2 py-0.5 ${c.status === "published" ? "bg-accent/20 text-accent-2" : "bg-white/5 text-muted"}`}>
                {c.status === "published" ? "Published" : "Draft"}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {nextCursor && <Link href={`/admin?after=${nextCursor}`} className="btn-ghost mt-4">More courses</Link>}
    </>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <AdminShell title="Courses">
      <Panel title="All courses">
        <Suspense fallback={<CardSkeleton lines={4} className="!border-0 !bg-transparent !p-0 !shadow-none" />}>
          <CourseTable searchParams={searchParams} />
        </Suspense>
      </Panel>
      <Panel title="New course">
        <AdminForm action={saveCourse} name="New course" submitLabel="Create course" savedHref="/admin/courses/{id}">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title"><input name="title" required maxLength={200} className={inputClass} /></Field>
            <Field label="Slug" hint="Used in the URL: lowercase, numbers and dashes"><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" className={inputClass} /></Field>
          </div>
          <Field label="Summary"><input name="summary" maxLength={500} className={inputClass} /></Field>
          <input type="hidden" name="status" value="draft" />
        </AdminForm>
      </Panel>
    </AdminShell>
  );
}
