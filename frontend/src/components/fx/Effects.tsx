import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/format";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

export function SplitText({
  text,
  italicWord,
  className,
}: {
  text: string;
  italicWord?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const words = text.split(" ");
  return (
    <span className={cn("inline-block", className)}>
      {words.map((word, idx) => {
        const clean = word.replace(/[.,]/g, "");
        const isItalic = italicWord && clean.toLowerCase() === italicWord.toLowerCase();
        return (
          <motion.span
            key={`${word}-${idx}`}
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reduced ? 0 : 0.65,
              delay: reduced ? 0 : idx * 0.045,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn("inline-block mr-[0.26em]", isItalic && "font-accent-italic")}
          >
            {word}
          </motion.span>
        );
      })}
    </span>
  );
}

export function RotatingText({
  items,
  intervalMs = 2400,
  className,
}: {
  items: string[];
  intervalMs?: number;
  className?: string;
}) {
  const [idx, setIdx] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const t = window.setInterval(() => {
      setIdx((i) => (i + 1) % items.length);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [items.length, intervalMs]);

  return (
    <span className={cn("relative inline-flex items-center overflow-hidden align-middle", className)}>
      <AnimatePresence mode="wait">
        <motion.span
          key={items[idx]}
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {items[idx]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function Magnet({
  children,
  strength = 0.2,
  className,
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setPos({ x: dx, y: dy });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => setPos({ x: 0, y: 0 })}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        transition: pos.x === 0 && pos.y === 0 ? "transform 280ms var(--ease-out)" : "none",
      }}
      className={cn("inline-block", className)}
    >
      {children}
    </div>
  );
}

export function SpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
      active: true,
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className={cn(
        "relative overflow-hidden rounded-lg border border-line bg-surface p-6 shadow-1 transition-shadow duration-200 hover:shadow-2",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, var(--accent-glow), transparent 65%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function CountUp({
  from = 0,
  to,
  suffix = "",
  durationMs = 900,
  className,
}: {
  from?: number;
  to: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [val, setVal] = useState(reduced ? to : from);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (reduced) {
      setVal(to);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || started.current) return;
        started.current = true;
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          setVal(Math.round(from + (to - from) * eased));
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      { threshold: 0.3 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [from, to, durationMs, reduced]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {val}
      {suffix}
    </span>
  );
}

export function DecryptedText({
  text,
  reveal,
  className,
}: {
  text: string;
  reveal: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (!reveal || reduced) {
      setShown(text);
      return;
    }
    const glyphs = "0123456789%₹$KLM";
    let frame = 0;
    const total = 12;
    const id = window.setInterval(() => {
      frame += 1;
      const resolvedCount = Math.floor((frame / total) * text.length);
      const next = text
        .split("")
        .map((ch, i) => (i < resolvedCount ? ch : glyphs[(frame + i) % glyphs.length]))
        .join("");
      setShown(next);
      if (frame >= total) {
        window.clearInterval(id);
        setShown(text);
      }
    }, 32);
    return () => window.clearInterval(id);
  }, [text, reveal, reduced]);

  return <span className={cn("font-mono tabular-nums", className)}>{shown}</span>;
}

export function RevealOnScroll({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: reduced ? 0 : 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function LogoLoop({ items }: { items: string[] }) {
  const [paused, setPaused] = useState(false);
  const doubled = [...items, ...items];
  return (
    <div
      className="relative overflow-hidden border-y border-line py-6 bg-surface/60"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="flex w-max gap-12 items-center whitespace-nowrap"
        style={{
          animation: "saviLogoLoop 28s linear infinite",
          animationPlayState: paused ? "paused" : "running",
        }}
      >
        {doubled.map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="font-mono text-sm tracking-wider uppercase text-ink-3 hover:text-ink transition-colors"
          >
            {item}
          </span>
        ))}
      </div>
      <style>{`@keyframes saviLogoLoop { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>
    </div>
  );
}
