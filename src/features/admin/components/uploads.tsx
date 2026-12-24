"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addMaterial, setThumbnail } from "../server/actions";
import { inputClass } from "./admin-form";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_MATERIAL = 50 * 1024 * 1024;

function storagePath(courseId: string, file: File) {
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";
  return `${courseId}/${Date.now()}-${safe}`;
}

type Msg = { ok: boolean; text: string } | null;

function Message({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return msg.ok ? (
    <span role="status" className="text-xs text-emerald-300">{msg.text}</span>
  ) : (
    <span role="alert" className="text-xs text-red-300">{msg.text}</span>
  );
}

/** Uploads straight to Storage with the admin's session (storage RLS: admins only), then records the path. */
export function ThumbnailUpload({ courseId }: { courseId: string }) {
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setMsg({ ok: false, text: "Use a JPG, PNG, WebP or AVIF image." });
    if (file.size > MAX_IMAGE) return setMsg({ ok: false, text: "Images must be under 5 MB." });
    setBusy(true);
    setMsg(null);
    const path = storagePath(courseId, file);
    const { error } = await createClient().storage.from("course-thumbnails").upload(path, file, { contentType: file.type });
    if (error) {
      setBusy(false);
      return setMsg({ ok: false, text: "Upload failed. Please try again." });
    }
    const res = await setThumbnail({ courseId, path });
    setBusy(false);
    setMsg(res?.status === "saved" ? { ok: true, text: res.message ?? "Thumbnail updated." } : { ok: false, text: res?.status === "error" ? res.message : "Upload failed." });
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-xs text-muted">
        Upload thumbnail
        <input type="file" accept={IMAGE_TYPES.join(",")} onChange={onChange} disabled={busy} className={`${inputClass} file:mr-3 file:rounded-full file:border-0 file:bg-accent file:px-3 file:py-1 file:text-xs file:text-white`} />
      </label>
      {busy ? <span className="text-xs text-muted">Uploading…</span> : <Message msg={msg} />}
    </div>
  );
}

export function MaterialUpload({ courseId }: { courseId: string }) {
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    const title = String(data.get("title") ?? "").trim();
    if (!(file instanceof File) || file.size === 0) return setMsg({ ok: false, text: "Choose a file." });
    if (!title) return setMsg({ ok: false, text: "Give the material a title." });
    if (file.size > MAX_MATERIAL) return setMsg({ ok: false, text: "Files must be under 50 MB." });
    setBusy(true);
    setMsg(null);
    const path = storagePath(courseId, file);
    const { error } = await createClient().storage.from("course-materials").upload(path, file, { contentType: file.type || "application/octet-stream" });
    if (error) {
      setBusy(false);
      return setMsg({ ok: false, text: "Upload failed. Please try again." });
    }
    const res = await addMaterial({ courseId, title, path });
    setBusy(false);
    if (res?.status === "saved") form.reset();
    setMsg(res?.status === "saved" ? { ok: true, text: "Material added." } : { ok: false, text: res?.status === "error" ? res.message : "Upload failed." });
  }

  return (
    <form onSubmit={onSubmit} aria-label="New material" className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-xs text-muted">
        Title
        <input name="title" required maxLength={200} className={inputClass} placeholder="Slides, starter code…" />
      </label>
      <label className="flex flex-col gap-1.5 text-xs text-muted">
        File
        <input name="file" type="file" required className={`${inputClass} file:mr-3 file:rounded-full file:border-0 file:bg-accent file:px-3 file:py-1 file:text-xs file:text-white`} />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={busy} className="btn px-5 py-2 text-xs">
          {busy ? "Uploading…" : "Upload material"}
        </button>
        <Message msg={msg} />
      </div>
    </form>
  );
}
