import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LogoMark, OrbitSpinner } from "./LogoMark";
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
      const target=document.querySelector(".pill-nav svg")?.getBoundingClientRect();
      const mark=ref.current?.querySelector(".intro-mark")?.getBoundingClientRect();
      const dots = gsap.utils.toArray<HTMLElement>(".intro-dots i");
      dots.forEach((dot, i) => gsap.set(dot, { x: Math.sin(i * 2.4) * (80 + i * 6), y: Math.cos(i * 2.4) * (70 + i * 5), scale: .4 + (i % 4) * .2, opacity: 0 }));
      tl.to(dots, { opacity: .8, duration: .4, stagger: .004 }, 0)
        .to(dots, { x: i => Math.sin(i / dots.length * Math.PI * 2) * 42, y: i => Math.cos(i / dots.length * Math.PI * 2) * 42 - 40, duration: .65, stagger: .005, ease: "power3.inOut" }, .3)
        .to(dots, { opacity: 0, duration: .25 }, .9)
        .fromTo(".intro-mark", { opacity: 0, scale: .85 }, { opacity: 1, scale: 1, duration: .4 }, .75)
        .fromTo(".intro-mark path", {strokeDasharray:100,strokeDashoffset:100},{strokeDashoffset:0,duration:.5},.65)
        .fromTo(".intro-mark svg > circle",{scale:.2,y:-25,opacity:0},{scale:1,y:0,opacity:1,duration:.35,ease:"back.out(2)"},1.05)
        .fromTo(".intro-ripple",{scale:.3,opacity:.6},{scale:5,opacity:0,duration:.5},1.1)
        .fromTo(".intro-letter", { y: 35, opacity:0 }, { y: 0,opacity:1, duration: .35,stagger:.04 }, 1.25)
        .fromTo(".intro-slogan", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .35 }, 1.6)
        .to(".intro-word,.intro-slogan",{opacity:0,duration:.2},2)
        .to(".intro-mark",{x:target&&mark?target.x-mark.x:0,y:target&&mark?target.y-mark.y:0,scale:target?target.width/110:.3,duration:.4,transformOrigin:"top left",ease:"power3.inOut"},2)
        .to(ref.current, { clipPath: "inset(0 0 100% 0)", duration: .4, ease: "power3.inOut" }, 2);
    }, ref);
    const max = window.setTimeout(finish, 2400);
    return () => { ctx.revert(); clearTimeout(max); for (const type of ["keydown", "wheel", "pointerdown", "touchmove"]) window.removeEventListener(type, skip); };
  }, [open, reduced]);
  if (!open) return null;
  return <div ref={ref} className="intro-overlay" aria-label="Welcome to SaVi Scout">
    <div className="intro-dots">{Array.from({ length: 40 }, (_, i) => <i key={i}/>)}</div>
    <div className="intro-mark relative"><LogoMark size={110}/><span className="intro-ripple"/></div>
    <div className="intro-word overflow-hidden text-4xl" aria-label="SaVi Scout">{Array.from("SaVi Scout").map((letter,i)=><span className={`intro-letter inline-block ${i>4?"font-accent-italic":"font-bold"}`} key={i}>{letter===" "?"\u00a0":letter}</span>)}</div>
    <p className="intro-slogan">Every hiring insight, source-audited.</p>
    <button className="intro-skip" onClick={() => setOpen(false)}>Skip intro <OrbitSpinner size={14}/></button>
  </div>;
}
