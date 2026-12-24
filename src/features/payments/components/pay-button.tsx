"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { startPaidBooking, type CheckoutDetails } from "../server/actions";

type RazorpayInstance = { open: () => void; on: (event: string, cb: () => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
    document.body.appendChild(script);
  });
}

export function PayButton({ sessionId, slug, label }: { sessionId: string; slug: string; label: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open(c: CheckoutDetails) {
    const secondsLeft = Math.floor((new Date(c.holdExpiresAt).getTime() - Date.now()) / 1000);
    const rzp = new window.Razorpay!({
      key: c.keyId,
      order_id: c.orderId,
      amount: c.amountPaise,
      currency: "INR",
      name: "Kreaishn Academy",
      description: c.description,
      prefill: c.email ? { email: c.email } : undefined,
      notes: { booking_id: c.bookingId },
      theme: { color: "#1f6bff" },
      // Close checkout before the seat hold lapses (Razorpay minimum is 60 s).
      timeout: Math.max(60, secondsLeft),
      // Success in the browser NEVER confirms the booking; the webhook does.
      handler: () => router.push("/dashboard?payment=processing"),
      modal: { ondismiss: () => router.refresh() },
    });
    rzp.on("payment.failed", () => setError("The payment didn't go through. You can try again while your seat is held."));
    rzp.open();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={pending}
        className="btn px-5 py-2 text-xs"
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await startPaidBooking({ sessionId, slug });
            if (res.status === "error") return setError(res.message);
            try {
              await loadCheckout();
              open(res.checkout);
            } catch {
              setError("Couldn't open the payment window. Check your connection and try again.");
            }
          })
        }
      >
        {pending ? "Opening checkout…" : label}
      </button>
      {error && (
        <p role="alert" className="max-w-60 text-right text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
