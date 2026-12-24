"use client";

import { useActionState, useState } from "react";
import { cancelBooking, type CancelState } from "../server/actions";

/** Two-step cancel: no accidental clicks, no window.confirm. */
export function CancelButton({ bookingId, paid }: { bookingId: string; paid: boolean }) {
  const [asking, setAsking] = useState(false);
  const [state, action, pending] = useActionState<CancelState, FormData>(cancelBooking, undefined);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="text-xs text-muted underline-offset-4 hover:text-fg hover:underline">
        Cancel booking
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col items-end gap-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <p className="max-w-64 text-right text-xs text-muted">
        {paid ? "Cancel this paid booking? We'll arrange your refund by email." : "Cancel this booking and free your seat?"}
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setAsking(false)} className="btn-ghost px-3 py-1.5 text-xs">
          Keep it
        </button>
        <button type="submit" disabled={pending} className="rounded-full bg-red-500/80 px-3 py-1.5 text-xs text-white hover:bg-red-500 disabled:opacity-60">
          {pending ? "Cancelling…" : "Yes, cancel"}
        </button>
      </div>
      {state?.status === "error" && (
        <p role="alert" className="text-xs text-red-300">
          {state.message}
        </p>
      )}
    </form>
  );
}
