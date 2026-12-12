import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { LogoMark, OrbitSpinner } from "./LogoMark";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/** Fired when the curtain starts to lift, so the landing hero can begin its own entrance underneath. */
export const INTRO_REVEAL_EVENT = "savi:intro-reveal";

/**
 * Plain-page brand intro, once per browser session.
 * A full silk-white screen (no navbar): scattered postings gather into the dotted S, the mint dot drops,
 * the wordmark rises letter by letter, then a curtain lifts onto the landing page (about 4.5 s, skippable).
 */
export function Intro() {
  const [open, setOpen] = useState(() => !sessionStorage.getItem("savi:intro"));
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!open || !ref.current) return;
    sessionStorage.setItem("savi:intro", "1");
    const root = document.documentElement;
    root.classList.add("intro-active");
    let revealed = false;
    const reveal = () => {
      if (revealed) return;
      revealed = true;
      root.classList.remove("intro-active");
      window.dispatchEvent(new Event(INTRO_REVEAL_EVENT));
    };
    const finish = () => { reveal(); setOpen(false); };
    const skip = (e: Event) => { if (e instanceof KeyboardEvent) e.preventDefault(); finish(); };
    for (const type of ["keydown", "wheel", "pointerdown", "touchmove"]) window.addEventListener(type, skip, { once: true });
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });
      if (reduced) { tl.call(reveal, [], 0).to(ref.current, { opacity: 0, duration: 0.3 }); return; }
      const dots = gsap.utils.toArray<HTMLElement>(".intro-dots i");
      const n = dots.length;
      dots.forEach((dot, i) => gsap.set(dot, { x: Math.sin(i * 2.4) * (140 + (i % 9) * 22), y: Math.cos(i * 2.4) * (110 + (i % 7) * 20), scale: 0.4 + (i % 4) * 0.25, opacity: 0 }));
      tl
        // 1. scattered postings drift in
        .to(dots, { opacity: 0.8, duration: 0.9, stagger: 0.008, ease: "power1.out" }, 0)
        .to(dots, { x: "+=14", y: "-=10", duration: 1.2, ease: "sine.inOut" }, 0.2)
        // 2. they gather into the S
        .to(dots, { x: (i) => Math.sin((i / n) * Math.PI * 2) * 44, y: (i) => Math.cos((i / n) * Math.PI * 2) * 44 - 40, duration: 1.1, stagger: 0.006, ease: "power3.inOut" }, 0.9)
        .to(dots, { opacity: 0, duration: 0.45 }, 1.95)
        .fromTo(".intro-mark", { opacity: 0, scale: 0.82 }, { opacity: 1, scale: 1, duration: 0.7, ease: "power2.out" }, 1.45)
        .fromTo(".intro-mark path", { strokeDasharray: 100, strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.9, ease: "power2.inOut" }, 1.4)
        // 3. the verified mint dot drops in with a ripple
        .fromTo(".intro-mark svg > circle", { scale: 0.2, y: -28, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.55, ease: "back.out(2.2)" }, 2.25)
        .fromTo(".intro-ripple", { scale: 0.3, opacity: 0.7 }, { scale: 6, opacity: 0, duration: 0.9, ease: "power2.out" }, 2.3)
        // 4. wordmark and slogan
        .fromTo(".intro-letter", { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, stagger: 0.05, ease: "power3.out" }, 2.45)
        .fromTo(".intro-slogan", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7, ease: "power2.out" }, 3.05)
        // 5. hold, then lift the curtain onto the landing page
        .call(reveal, [], 3.75)
        .to(".intro-mark,.intro-word,.intro-slogan", { y: -26, opacity: 0, scale: 1.04, duration: 0.7, ease: "power2.in" }, 3.65)
        .to(ref.current, { clipPath: "inset(0 0 100% 0)", duration: 1, ease: "power3.inOut" }, 3.75);
    }, ref);
    const max = window.setTimeout(finish, 6500);
    return () => {
      ctx.revert();
      clearTimeout(max);
      root.classList.remove("intro-active");
      for (const type of ["keydown", "wheel", "pointerdown", "touchmove"]) window.removeEventListener(type, skip);
    };
  }, [open, reduced]);
  if (!open) return null;
  return createPortal(<div ref={ref} className="intro-overlay" role="dialog" aria-modal="true" aria-label="Welcome to SaVi Scout">
    <div className="intro-dots">{Array.from({ length: 64 }, (_, i) => <i key={i}/>)}</div>
    <div className="intro-mark relative"><LogoMark size={110}/><span className="intro-ripple"/></div>
    <div className="intro-word overflow-hidden text-4xl" aria-label="SaVi Scout">{Array.from("SaVi Scout").map((letter,i)=><span className={`intro-letter inline-block ${i>4?"font-accent-italic":"font-bold"}`} key={i}>{letter===" "?" ":letter}</span>)}</div>
    <p className="intro-slogan">Every hiring insight, source-audited.</p>
    <button className="intro-skip" onClick={() => setOpen(false)}>Skip intro <OrbitSpinner size={14}/></button>
  </div>, document.body);
}
