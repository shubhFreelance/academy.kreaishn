"use client";

import { useRouter } from "next/navigation";
import { cloneElement, useActionState, useEffect, useId, useRef } from "react";
import type { AdminFormState } from "../schema";

type Action = (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;

/** A form bound to an admin server action, with inline saved/error feedback. */
export function AdminForm({
  action,
  name,
  submitLabel,
  children,
  savedHref,
  resetOnSave = false,
  danger = false,
  className = "",
}: {
  action: Action;
  name: string;
  submitLabel: string;
  children?: React.ReactNode;
  /** Navigate after a save; "{id}" is replaced with the saved record's id. */
  savedHref?: string;
  resetOnSave?: boolean;
  danger?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, undefined);

  useEffect(() => {
    if (state?.status !== "saved") return;
    if (savedHref && state.id) router.push(savedHref.replace("{id}", state.id));
    else if (resetOnSave) ref.current?.reset();
  }, [state, savedHref, resetOnSave, router]);

  return (
    <form ref={ref} action={formAction} aria-label={name} className={`flex flex-col gap-3 ${className}`}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className={danger ? "rounded-full bg-red-500/80 px-4 py-2 text-xs text-white hover:bg-red-500 disabled:opacity-60" : "btn px-5 py-2 text-xs"}
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        {state?.status === "saved" && (
          <span role="status" className="text-xs text-emerald-300">
            {state.message ?? "Saved."}
          </span>
        )}
        {state?.status === "error" && (
          <span role="alert" className="text-xs text-red-300">
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}

/** Label + control; the hint is linked with aria-describedby so it isn't part of the field's name. */
export function Field({ label, children, hint }: { label: string; children: React.ReactElement<{ "aria-describedby"?: string }>; hint?: string }) {
  const hintId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-xs text-muted">
        {label}
        {hint ? cloneElement(children, { "aria-describedby": hintId }) : children}
      </label>
      {hint && (
        <span id={hintId} className="text-[11px] text-faint">
          {hint}
        </span>
      )}
    </div>
  );
}

export const inputClass = "w-full rounded-xl border border-line bg-bg/60 px-3.5 py-2.5 text-sm text-fg placeholder:text-muted/60 focus:border-accent-2";
