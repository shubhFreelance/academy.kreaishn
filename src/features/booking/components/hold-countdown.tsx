"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function remaining(expiresAt: string) {
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

/** Time left on a seat hold; refreshes the page once it lapses so the booking drops off. */
export function HoldCountdown({ expiresAt }: { expiresAt: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(() => remaining(expiresAt));

  useEffect(() => {
    const id = setInterval(() => {
      const next = remaining(expiresAt);
      setLeft(next);
      if (next === 0) {
        clearInterval(id);
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt, router]);

  return (
    <span role="timer" className={`text-xs tabular-nums ${left > 0 ? "text-amber-300" : "text-muted"}`}>
      {left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left to pay` : "Hold expired"}
    </span>
  );
}
