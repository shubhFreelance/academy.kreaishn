"use client";

import { useActionState } from "react";
import { bookFreeSession, type BookState } from "../server/actions";

export function BookButton({ sessionId, slug }: { sessionId: string; slug: string }) {
  const [state, action, pending] = useActionState<BookState, FormData>(bookFreeSession, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" disabled={pending} className="btn px-5 py-2 text-xs">
        {pending ? "Booking…" : "Book free seat"}
      </button>
      {state?.status === "error" && (
        <p role="alert" className="max-w-56 text-right text-xs text-red-300">
          {state.message}
        </p>
      )}
    </form>
  );
}
