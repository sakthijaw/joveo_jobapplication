import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "@/hooks/useReducedMotion";
gsap.registerPlugin(ScrollTrigger);

export function Aura({ a = "lavender", b = "sky" }: { a?: string; b?: string }) {
  return <div className="aura" aria-hidden="true" style={{ "--aura-a": `var(--aura-${a})`, "--aura-b": `var(--aura-${b})` } as CSSProperties}/>;
}
export function Section({ children, id, a, b, className = "" }: { children: ReactNode; id?: string; a?: string; b?: string; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { const observer = new IntersectionObserver(([e]) => ref.current?.classList.toggle("in-view", e.isIntersecting), { rootMargin: "100px" }); if (ref.current) observer.observe(ref.current); return () => observer.disconnect(); }, []);
  return <section ref={ref} id={id} className={`section ${className}`}>{a && <Aura a={a} b={b}/>}<div className="silk-container">{children}</div></section>;
}
export function Reveal({ children, effect = "rise", className = "" }: { children: ReactNode; effect?: "rise" | "mask" | "side" | "scale"; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); o.disconnect(); } }, { threshold: .08, rootMargin: "0px 0px 50px" }); if (ref.current) o.observe(ref.current.parentElement || ref.current); return () => o.disconnect(); }, []);
  return <div ref={ref} data-effect={effect} className={`reveal ${visible ? "" : "pending"} ${className}`}>{children}</div>;
}
export function Parallax({ children, className = "", amount = 50, rotate = 0 }: { children: ReactNode; className?: string; amount?: number; rotate?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || !ref.current) return;
    const ctx = gsap.context(() => { gsap.fromTo(ref.current, { y: amount, rotate: -rotate }, { y: -amount, rotate, ease: "none", scrollTrigger: { trigger: ref.current, start: "top bottom", end: "bottom top", scrub: .8 } }); }, ref);
    return () => ctx.revert();
  }, [amount, reduced, rotate]);
  return <div ref={ref} className={className}>{children}</div>;
}
