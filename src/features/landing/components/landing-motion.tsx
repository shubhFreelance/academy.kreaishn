"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * All landing-page choreography:
 * - hero entrance timeline ([data-hero]) + selection sweep over the key word ([data-hero-mark])
 * - scroll reveals ([data-up], batched)
 * - pinned learning-path list that lights up one level at a time ([data-path], [data-level])
 */
export function LandingMotion({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.fromTo(
          "[data-hero]",
          { opacity: 0, y: 32, filter: "blur(8px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 1, stagger: 0.09 },
        ).fromTo("[data-hero-mark]", { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "power2.inOut" }, 0.55);

        ScrollTrigger.batch("[data-up]", {
          start: "top 88%",
          once: true,
          onEnter: (els) =>
            gsap.fromTo(
              els,
              { opacity: 0, y: 40 },
              { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.1, overwrite: true },
            ),
        });
      });

      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1024px)", () => {
        const levels = gsap.utils.toArray<HTMLElement>("[data-level]");
        const bar = document.querySelector<HTMLElement>("[data-path-bar]");
        const setActive = (i: number) =>
          levels.forEach((el, n) => {
            el.dataset.active = String(n === i);
            el.dataset.past = String(n < i);
          });
        setActive(0);
        ScrollTrigger.create({
          trigger: "[data-path]",
          start: "top top",
          end: `+=${levels.length * 45}%`,
          pin: true,
          scrub: true,
          onUpdate: (self) => {
            setActive(Math.min(levels.length - 1, Math.floor(self.progress * levels.length)));
            if (bar) bar.style.transform = `scaleY(${self.progress})`;
          },
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set("[data-hero], [data-up]", { opacity: 1 });
      });
    },
    { scope },
  );

  return <div ref={scope}>{children}</div>;
}
