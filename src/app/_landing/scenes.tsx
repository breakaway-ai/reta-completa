"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

function useScene(play: (root: HTMLDivElement) => void) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => play(root));
    },
    { scope: ref },
  );
  return ref;
}

function Eyes({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g className="eyes">
      <ellipse cx={cx - 11} cy={cy} rx="5.2" ry="6" fill="#1a1f1c" />
      <ellipse cx={cx + 11} cy={cy} rx="5.2" ry="6" fill="#1a1f1c" />
      <circle cx={cx - 9.4} cy={cy - 2} r="1.7" fill="white" />
      <circle cx={cx + 12.6} cy={cy - 2} r="1.7" fill="white" />
    </g>
  );
}

/** Personaje original, redondo, jugando fútbol. */
export function SceneFutbol() {
  const ref = useScene((root) => {
    gsap.to(root.querySelector(".ball"), {
      x: 78,
      y: -40,
      duration: 0.85,
      yoyo: true,
      repeat: -1,
      ease: "power1.inOut",
    });
    gsap.to(root.querySelector(".leg"), {
      rotation: -26,
      transformOrigin: "40% 15%",
      duration: 0.42,
      yoyo: true,
      repeat: -1,
      ease: "power2.inOut",
    });
    gsap.to(root.querySelector(".eyes"), {
      scaleY: 0.12,
      transformOrigin: "center",
      duration: 0.1,
      repeat: -1,
      yoyo: true,
      repeatDelay: 2.6,
    });
  });
  return (
    <div ref={ref} className="overflow-hidden rounded-[1.4rem] bg-[#d9efe0]">
      <svg viewBox="0 0 360 250" role="img" aria-label="Una persona patea un balón en una cancha verde." className="h-auto w-full">
        <rect width="360" height="250" fill="#e7f6ec" />
        <ellipse cx="180" cy="230" rx="170" ry="28" fill="#1f7a45" />
        <path d="M20 168c40 18 90 18 140 0s100-10 180 8v74H20Z" fill="#2f8d55" />
        <g stroke="white" strokeWidth="3" fill="none" opacity="0.85">
          <rect x="46" y="78" width="118" height="78" rx="4" />
          <path d="M164 117h-28" />
        </g>
        <g className="player">
          <ellipse cx="168" cy="196" rx="28" ry="7" fill="#123c28" opacity="0.18" />
          <g className="leg">
            <path d="M150 150c-6 22-2 40 16 48" stroke="#f0b48a" strokeWidth="14" strokeLinecap="round" fill="none" />
            <ellipse cx="170" cy="198" rx="12" ry="6" fill="#1a1f1c" />
          </g>
          <path d="M156 112c8 36 18 48 8 62" stroke="#f6f4ee" strokeWidth="16" strokeLinecap="round" />
          <rect x="132" y="108" width="52" height="46" rx="20" fill="#1f7a45" />
          <path d="M140 118h36" stroke="#f0b429" strokeWidth="4" strokeLinecap="round" />
          <circle cx="158" cy="78" r="28" fill="#f0b48a" />
          <path d="M132 74c2-24 22-36 40-28 6 18-4 34-18 38-16 2-24-2-22-10Z" fill="#2a2118" />
          <Eyes cx={160} cy={80} />
          <path d="M150 92c6 8 16 8 22 0" stroke="#c4543a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <circle cx="142" cy="90" r="4" fill="#e7a08a" opacity="0.8" />
        </g>
        <g className="ball">
          <circle cx="196" cy="188" r="16" fill="white" stroke="#1a1f1c" strokeWidth="2" />
          <path d="M190 178l8 6-2 10-10-2z" fill="#1f7a45" />
        </g>
      </svg>
    </div>
  );
}

/** Personaje original jugando pádel. */
export function ScenePadel() {
  const ref = useScene((root) => {
    gsap.to(root.querySelector(".paddle"), {
      rotation: 22,
      transformOrigin: "30% 70%",
      duration: 0.45,
      yoyo: true,
      repeat: -1,
      ease: "power2.inOut",
    });
    gsap.to(root.querySelector(".pball"), {
      x: -64,
      y: 18,
      duration: 0.7,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
    });
    gsap.to(root.querySelector(".eyes"), {
      scaleY: 0.12,
      transformOrigin: "center",
      duration: 0.1,
      repeat: -1,
      yoyo: true,
      repeatDelay: 3,
    });
  });
  return (
    <div ref={ref} className="overflow-hidden rounded-[1.4rem] bg-[#d5ebe4]">
      <svg viewBox="0 0 360 250" role="img" aria-label="Una persona juega pádel con una pala redonda." className="h-auto w-full">
        <rect width="360" height="250" fill="#e5f3ef" />
        <rect x="28" y="36" width="304" height="150" rx="18" fill="#8fd0c0" />
        <path d="M180 36v150" stroke="white" strokeWidth="4" />
        <rect x="40" y="48" width="16" height="126" rx="6" fill="#d7ece6" opacity="0.7" />
        <rect x="304" y="48" width="16" height="126" rx="6" fill="#d7ece6" opacity="0.7" />
        <ellipse cx="200" cy="214" rx="36" ry="8" fill="#123c28" opacity="0.15" />
        <path d="M188 150c6 28 4 40 18 46" stroke="#c9845a" strokeWidth="13" strokeLinecap="round" />
        <ellipse cx="214" cy="198" rx="12" ry="6" fill="#1a1f1c" />
        <rect x="168" y="112" width="48" height="44" rx="18" fill="#f0b429" />
        <circle cx="192" cy="82" r="27" fill="#c9845a" />
        <path d="M168 78c4-22 24-32 42-22 2 16-8 30-20 32-14 0-24-2-22-10Z" fill="#3a2418" />
        <Eyes cx={194} cy={84} />
        <path d="M184 96c5 6 14 6 18 0" stroke="#8d3b32" strokeWidth="2.3" fill="none" strokeLinecap="round" />
        <g className="paddle">
          <rect x="214" y="118" width="10" height="36" rx="5" fill="#5c4636" />
          <ellipse cx="236" cy="112" rx="22" ry="26" fill="#1f7a45" />
          <ellipse cx="236" cy="112" rx="12" ry="14" fill="#f6f4ee" />
        </g>
        <g className="pball">
          <circle cx="268" cy="96" r="9" fill="#f2e15a" stroke="#1a1f1c" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
}

/** Personaje original apartando una cancha desde el celular. */
export function ScenePhone() {
  const ref = useScene((root) => {
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
    tl.to(root.querySelector(".thumb"), { y: 6, duration: 0.18, yoyo: true, repeat: 1 })
      .to(root.querySelector(".screen-idle"), { autoAlpha: 0, duration: 0.2 }, "<")
      .to(root.querySelector(".screen-ok"), { autoAlpha: 1, duration: 0.2 }, "<")
      .to({}, { duration: 1.1 })
      .to(root.querySelector(".screen-ok"), { autoAlpha: 0, duration: 0.2 })
      .to(root.querySelector(".screen-idle"), { autoAlpha: 1, duration: 0.2 }, "<");
    gsap.to(root.querySelector(".eyes"), {
      scaleY: 0.12,
      transformOrigin: "center",
      duration: 0.1,
      repeat: -1,
      yoyo: true,
      repeatDelay: 2.8,
    });
  });
  return (
    <div ref={ref} className="overflow-hidden rounded-[1.4rem] bg-[#f8f1dc]">
      <svg viewBox="0 0 360 250" role="img" aria-label="Una persona aparta una cancha desde su celular." className="h-auto w-full">
        <rect width="360" height="250" fill="#fbf6ea" />
        <rect x="18" y="28" width="150" height="110" rx="16" fill="#1f7a45" />
        <path d="M34 48h70" stroke="#f0b429" strokeWidth="6" strokeLinecap="round" />
        <path d="M34 66h48" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
        <circle cx="48" cy="100" r="14" fill="white" opacity="0.9" />
        <ellipse cx="150" cy="214" rx="40" ry="8" fill="#123c28" opacity="0.12" />
        <path d="M132 156c8 24 10 36 24 40" stroke="#8d5a3c" strokeWidth="13" strokeLinecap="round" />
        <ellipse cx="162" cy="198" rx="12" ry="6" fill="#1a1f1c" />
        <rect x="112" y="118" width="50" height="42" rx="18" fill="#123c28" />
        <circle cx="136" cy="88" r="26" fill="#8d5a3c" />
        <path d="M114 84c3-20 22-30 40-20 1 14-8 28-18 30-14 1-24-2-22-10Z" fill="#1a1f1c" />
        <Eyes cx={138} cy={90} />
        <path d="M128 102c5 6 14 6 18 0" stroke="#f0b48a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <g>
          <rect x="196" y="46" width="128" height="168" rx="22" fill="#1a1f1c" />
          <rect x="206" y="58" width="108" height="144" rx="14" fill="white" />
          <g className="screen-idle">
            <rect x="216" y="72" width="88" height="46" rx="10" fill="#e5f4ea" />
            <path d="M228 88h40" stroke="#1f7a45" strokeWidth="4" strokeLinecap="round" />
            <path d="M228 102h28" stroke="#5c665f" strokeWidth="3" strokeLinecap="round" />
            <rect x="216" y="132" width="88" height="28" rx="14" fill="#1f7a45" />
            <path d="M238 146h44" stroke="white" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g className="screen-ok" opacity="0">
            <circle cx="260" cy="118" r="28" fill="#e5f4ea" />
            <path d="M246 118l10 10 18-20" fill="none" stroke="#1f7a45" strokeWidth="5" strokeLinecap="round" />
          </g>
        </g>
        <g className="thumb">
          <ellipse cx="248" cy="168" rx="14" ry="10" fill="#f0b48a" />
        </g>
      </svg>
    </div>
  );
}
