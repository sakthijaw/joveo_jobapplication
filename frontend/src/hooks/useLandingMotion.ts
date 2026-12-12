import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { INTRO_REVEAL_EVENT } from "@/components/brand/Intro";

gsap.registerPlugin(ScrollTrigger);

const EASE = "power3.out";

/** Wrap every word of a heading in a masked span so it can rise into view. Returns a restore function. */
function splitWords(el: HTMLElement): { words: HTMLElement[]; restore: () => void } {
  const original = el.innerHTML;
  const words: HTMLElement[] = [];
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent ?? "").split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(" "));
            return;
          }
          const mask = document.createElement("span");
          mask.style.cssText = "display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em";
          const inner = document.createElement("span");
          inner.style.cssText = "display:inline-block;will-change:transform";
          inner.textContent = part;
          mask.appendChild(inner);
          frag.appendChild(mask);
          words.push(inner);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    });
  };
  walk(el);
  return { words, restore: () => { el.innerHTML = original; } };
}

/**
 * Scroll-linked motion for the public landing page. Everything here animates
 * transform/opacity only, targets inner elements (never the `.reveal` wrappers)
 * and is skipped entirely when the visitor prefers reduced motion.
 */
export function useLandingMotion(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const scope = root.current;
    if (!scope) return;
    const mm = gsap.matchMedia();
    const restorers: Array<() => void> = [];
    const bar = document.createElement("div");
    bar.setAttribute("aria-hidden", "true");
    bar.style.cssText = "position:fixed;left:0;top:0;height:3px;width:100%;transform-origin:0 50%;transform:scaleX(0);z-index:90;pointer-events:none;background:linear-gradient(90deg,var(--indigo),var(--mint))";
    document.body.appendChild(bar);

    mm.add(
      { reduce: "(prefers-reduced-motion: reduce)", small: "(max-width: 800px)" },
      (ctx) => {
        const c = ctx.conditions as { reduce: boolean; small: boolean };
        if (c.reduce) { bar.style.display = "none"; return; }
        bar.style.display = "";
        const k = c.small ? 0.5 : 1; // amplitude scale
        const q = <T extends Element = HTMLElement>(sel: string) => gsap.utils.toArray<T>(sel, scope);

        document.documentElement.classList.add("motion-ok");

        // Hero entrance: waits for the intro curtain on first visit, plays straight away on later visits.
        const heroH1 = scope.querySelector<HTMLElement>(".hero h1");
        if (heroH1) {
          const split = splitWords(heroH1);
          restorers.push(split.restore);
          const intro = gsap.timeline({ paused: true, defaults: { ease: EASE } });
          intro
            .from(".hero .eyebrow", { y: 16, opacity: 0, duration: 0.8 }, 0)
            .from(split.words, { yPercent: 115, rotate: 3, duration: 1.1, stagger: 0.08 }, 0.1)
            .from(".hero-sub", { y: 26, opacity: 0, duration: 0.9 }, 0.6)
            .from(".hero-actions > *", { y: 22, opacity: 0, duration: 0.8, stagger: 0.12, clearProps: "transform" }, 0.8)
            .from(".command-preview", { y: 22, opacity: 0, duration: 0.9 }, 1.0)
            .from(".hero-art", { opacity: 0, duration: 1.6, ease: "power2.out" }, 0.2)
            .from(".hero-sculpture", { scale: 0.9, duration: 1.8, ease: "power2.out" }, 0.2)
            .from(".floating-proof", { opacity: 0, duration: 1.1 }, 1.1)
            .from(".hero-bottom", { opacity: 0, duration: 0.9 }, 1.3);
          if (document.documentElement.classList.contains("intro-active")) {
            const go = () => { intro.play(); };
            window.addEventListener(INTRO_REVEAL_EVENT, go, { once: true });
            restorers.push(() => window.removeEventListener(INTRO_REVEAL_EVENT, go));
          } else {
            intro.delay(0.15).play();
          }
        }

        // 0. reading progress line
        gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

        // 1. hero: separate depth layers drift at different speeds
        const hero = scope.querySelector<HTMLElement>(".hero");
        if (hero) {
          const st = { trigger: hero, start: "top top", end: "bottom top", scrub: 0.8 };
          gsap.to(".hero-copy", { y: -50 * k, opacity: 0.35, ease: "none", scrollTrigger: st });
          gsap.to(".hero-art", { y: -110 * k, scale: 1.06, ease: "none", scrollTrigger: st });
          gsap.to(".floating-proof", { y: -190 * k, ease: "none", scrollTrigger: st });
          gsap.to(".hero-bottom", { y: -20 * k, opacity: 0, ease: "none", scrollTrigger: { ...st, end: "60% top" } });
        }

        // 2. headings: words rise out of a mask
        q(".h2-title").forEach((h) => {
          const { words, restore } = splitWords(h);
          restorers.push(restore);
          gsap.from(words, { yPercent: 115, rotate: 3, duration: 0.9, ease: EASE, stagger: 0.045, scrollTrigger: { trigger: h, start: "top 88%", once: true } });
        });

        // 3. "guesswork" lines slide in one after another, the card settles with depth
        gsap.from(q(".guess-line"), { x: -36, opacity: 0, duration: 0.8, ease: EASE, stagger: 0.14, scrollTrigger: { trigger: ".guess-lines", start: "top 82%", once: true } });
        q(".before-after > .silk-card").forEach((card) =>
          gsap.fromTo(card, { y: 70 * k, rotate: 3 }, { y: -30 * k, rotate: -1, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: 0.9 } }),
        );

        // 4. product rows enter from alternating sides, their visuals drift inside
        q(".product-row").forEach((row, i) => {
          gsap.from(row, { x: (i % 2 ? 60 : -60) * k, opacity: 0, duration: 1, ease: EASE, clearProps: "transform", scrollTrigger: { trigger: row, start: "top 86%", once: true } });
          const vis = row.querySelector(".product-visual");
          if (vis) gsap.fromTo(vis, { y: 22 * k }, { y: -22 * k, ease: "none", scrollTrigger: { trigger: row, start: "top bottom", end: "bottom top", scrub: 0.7 } });
        });

        // 5. how-it-works steps rise in sequence
        ScrollTrigger.batch(q(".step"), { start: "top 88%", once: true, onEnter: (els) => gsap.from(els, { y: 50 * k, opacity: 0, scale: 0.97, duration: 0.9, ease: EASE, stagger: 0.12, clearProps: "transform" }) });

        // 6. sample brief grows into place; its insights follow
        const brief = scope.querySelector(".sample-brief");
        if (brief) gsap.fromTo(brief, { y: 90 * k, scale: 0.94 }, { y: 0, scale: 1, ease: "none", scrollTrigger: { trigger: brief, start: "top 100%", end: "top 40%", scrub: 0.8 } });
        ScrollTrigger.batch(q(".sample-insight"), { start: "top 92%", once: true, onEnter: (els) => gsap.from(els, { x: 28, opacity: 0, duration: 0.7, ease: EASE, stagger: 0.12 }) });

        // 7. use cases, promises and questions cascade (transform cleared so hover effects still work)
        ScrollTrigger.batch(q(".usecase-card"), { start: "top 92%", once: true, onEnter: (els) => gsap.from(els, { y: 60 * k, opacity: 0, rotate: 1.5, duration: 0.9, ease: EASE, stagger: 0.12, clearProps: "transform" }) });
        ScrollTrigger.batch(q(".trust-item"), { start: "top 92%", once: true, onEnter: (els) => gsap.from(els, { x: 32 * k, opacity: 0, duration: 0.7, ease: EASE, stagger: 0.1, clearProps: "transform" }) });
        ScrollTrigger.batch(q(".faq-list > *"), { start: "top 94%", once: true, onEnter: (els) => gsap.from(els, { y: 22, opacity: 0, duration: 0.6, ease: EASE, stagger: 0.08, clearProps: "transform" }) });

        // 9. kicker lines draw in, supporting paragraphs rise under their headings
        ScrollTrigger.batch(q(".section .eyebrow, .page-hero .eyebrow"), { start: "top 94%", once: true, onEnter: (els) => gsap.fromTo(els, { x: -16 * k, opacity: 0 }, { x: 0, opacity: 1, duration: 0.8, ease: EASE, stagger: 0.1, overwrite: "auto", clearProps: "transform,opacity" }) });
        ScrollTrigger.batch(q(".section-head p:not(.eyebrow), .editorial-split > div > p:not(.eyebrow), .how-sticky > p:not(.eyebrow), .faq-wrap p:not(.eyebrow)"), { start: "top 92%", once: true, onEnter: (els) => gsap.from(els, { y: 26 * k, opacity: 0, duration: 0.9, ease: EASE, stagger: 0.1, clearProps: "transform" }) });

        // 10. data visuals fill in when their row arrives: bars grow, bands wipe, chips pop
        const fill = (root: Element, start = "top 80%") => {
          const st = { trigger: root, start, once: true };
          const bars = root.querySelectorAll(".skill-bar i");
          if (bars.length) gsap.from(bars, { scaleX: 0, transformOrigin: "0 50%", duration: 1.2, ease: "power3.out", stagger: 0.1, scrollTrigger: st });
          const band = root.querySelectorAll(".salary-track, .competition-scale");
          if (band.length) gsap.from(band, { clipPath: "inset(0 100% 0 0)", duration: 1.3, ease: "power3.inOut", scrollTrigger: st });
          const big = root.querySelectorAll(".big-number");
          if (big.length) gsap.from(big, { y: 20, opacity: 0, scale: 0.96, duration: 0.9, ease: EASE, scrollTrigger: st });
          const chips = root.querySelectorAll(".chip-row .chip, .chip-row > *");
          if (chips.length) gsap.from(chips, { scale: 0.8, opacity: 0, duration: 0.6, ease: "back.out(1.8)", stagger: 0.07, clearProps: "transform", scrollTrigger: st });
          const labels = root.querySelectorAll(".range-labels, .tile-note");
          if (labels.length) gsap.from(labels, { opacity: 0, y: 8, duration: 0.8, delay: 0.4, ease: EASE, scrollTrigger: st });
        };
        q(".product-row").forEach((row) => fill(row, "top 78%"));
        const sb = scope.querySelector(".sample-brief");
        if (sb) fill(sb, "top 70%");

        // 11. how-it-works: the step nearest the middle of the screen is emphasised
        q(".how-grid .step").forEach((step) => ScrollTrigger.create({ trigger: step, start: "top 62%", end: "bottom 38%", toggleClass: { targets: step, className: "is-active" } }));

        // 12. footer glides in last
        const foot = scope.parentElement?.querySelector(".compact-footer");
        if (foot) gsap.from(foot, { y: 46 * k, opacity: 0, duration: 1, ease: EASE, clearProps: "transform", scrollTrigger: { trigger: foot, start: "top 98%", once: true } });

        // 8. closing line drifts up and settles
        const last = scope.querySelector<HTMLElement>("section:last-of-type");
        if (last) gsap.fromTo(last.querySelector(".silk-container") ?? last, { y: 60 * k, scale: 0.96 }, { y: 0, scale: 1, ease: "none", scrollTrigger: { trigger: last, start: "top 100%", end: "center 70%", scrub: 0.8 } });
      },
    );

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    const t = window.setTimeout(refresh, 1200);

    return () => {
      window.clearTimeout(t);
      window.removeEventListener("load", refresh);
      mm.revert();
      document.documentElement.classList.remove("motion-ok");
      restorers.forEach((r) => r());
      bar.remove();
    };
  }, [root]);
}
