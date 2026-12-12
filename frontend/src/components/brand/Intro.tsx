import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LogoMark, OrbitSpinner } from "./LogoMark";
import { Wordmark } from "./Wordmark";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export function Intro() {
  const [open, setOpen] = useState(() => !sessionStorage.getItem("savi:intro"));
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!open || !ref.current) return;
    sessionStorage.setItem("savi:intro", "1");
    const finish = () => setOpen(false);
    const skip = (e: Event) => { if (e instanceof KeyboardEvent) e.preventDefault(); finish(); };
    for (const type of ["keydown", "wheel", "pointerdown", "touchmove"]) window.addEventListener(type, skip, { once: true });
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });
      if (reduced) { tl.to(ref.current, { opacity: 0, duration: .3 }); return; }
      const dots = gsap.utils.toArray<HTMLElement>(".intro-dots i");
      dots.forEach((dot, i) => gsap.set(dot, { x: Math.sin(i * 2.4) * (80 + i * 6), y: Math.cos(i * 2.4) * (70 + i * 5), scale: .4 + (i % 4) * .2, opacity: 0 }));
      tl.to(dots, { opacity: .8, duration: .4, stagger: .004 }, 0)
        .to(dots, { x: i => Math.sin(i / dots.length * Math.PI * 2) * 42, y: i => Math.cos(i / dots.length * Math.PI * 2) * 42 - 40, duration: .65, stagger: .005, ease: "power3.inOut" }, .3)
        .to(dots, { opacity: 0, duration: .25 }, .9)
        .fromTo(".intro-mark", { opacity: 0, scale: .85 }, { opacity: 1, scale: 1, duration: .4 }, .75)
        .fromTo(".intro-word", { clipPath: "inset(0 100% 0 0)", y: 8 }, { clipPath: "inset(0 0% 0 0)", y: 0, duration: .5 }, 1.15)
        .fromTo(".intro-slogan", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .35 }, 1.6)
        .to(ref.current, { clipPath: "inset(0 0 100% 0)", duration: .4, ease: "power3.inOut" }, 2);
    }, ref);
    const max = window.setTimeout(finish, 2400);
    return () => { ctx.revert(); clearTimeout(max); for (const type of ["keydown", "wheel", "pointerdown", "touchmove"]) window.removeEventListener(type, skip); };
  }, [open, reduced]);
  if (!open) return null;
  return <div ref={ref} className="intro-overlay" aria-label="Welcome to SaVi Scout">
    <div className="intro-dots">{Array.from({ length: 40 }, (_, i) => <i key={i}/>)}</div>
    <div className="intro-mark"><LogoMark size={110}/></div>
    <div className="intro-word"><Wordmark size="lg" showMark={false}/></div>
    <p className="intro-slogan">Every hiring insight, source-audited.</p>
    <button className="intro-skip" onClick={() => setOpen(false)}>Skip intro <OrbitSpinner size={14}/></button>
  </div>;
}
