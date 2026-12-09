"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionConfig, motion } from "motion/react";
import { useRef, type ComponentProps, type ReactNode } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const ANIMATED = "[data-hero],[data-hero-card],[data-papel],[data-reveal],[data-step],[data-bubble]";

/** GSAP muestra lo que el CSS escondió: el hero al cargar y el resto al hacer scroll. */
export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      (window as { __landingMotion?: boolean }).__landingMotion = true;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const hidden = (y: number) => ({ autoAlpha: 0, translate: `0 ${y}px` });
        const shown = { autoAlpha: 1, translate: "0 0px", clearProps: "translate" };
        gsap
          .timeline({ defaults: { ease: "power3.out", duration: 0.7 } })
          .fromTo("[data-papel]", hidden(-12), shown, 0)
          .fromTo("[data-hero]", hidden(24), { ...shown, stagger: 0.1 }, 0.1)
          .fromTo(
            "[data-hero-card]",
            { autoAlpha: 0, y: 48, rotation: 3 },
            { autoAlpha: 1, y: 0, rotation: 0, duration: 0.9, ease: "back.out(1.4)", clearProps: "transform" },
            0.35,
          );
        ScrollTrigger.batch("[data-reveal]", {
          start: "top 90%",
          once: true,
          onEnter: (els) => {
            gsap.fromTo(els, hidden(28), { ...shown, duration: 0.6, stagger: 0.08, ease: "power2.out" });
          },
        });
        gsap.utils.toArray<HTMLElement>("[data-step]").forEach((step) => {
          gsap.fromTo(
            step,
            { autoAlpha: 0, translate: "-20px 0" },
            {
              autoAlpha: 1,
              translate: "0px 0",
              clearProps: "translate",
              duration: 0.6,
              ease: "power2.out",
              scrollTrigger: { trigger: step, start: "top 88%", once: true },
            },
          );
          const line = step.querySelector("[data-step-line]");
          if (line) {
            gsap.fromTo(
              line,
              { scaleY: 0 },
              {
                scaleY: 1,
                transformOrigin: "50% 0%",
                ease: "none",
                scrollTrigger: { trigger: step, start: "top 70%", end: "bottom 60%", scrub: 0.5 },
              },
            );
          }
        });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        delete document.documentElement.dataset.motion;
        gsap.set(root.current?.querySelectorAll(ANIMATED) ?? [], { clearProps: "all" });
      });
    },
    { scope: root },
  );

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className="contents">
        {children}
      </div>
    </MotionConfig>
  );
}

const spring = { type: "spring", stiffness: 380, damping: 26 } as const;

export function LiftCard({ children, className, ...props }: ComponentProps<typeof motion.article>) {
  return (
    <motion.article {...props} className={className} whileHover={{ y: -6 }} whileTap={{ scale: 0.985 }} transition={spring}>
      {children}
    </motion.article>
  );
}
