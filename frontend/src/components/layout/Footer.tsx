import { useReducedMotion } from "@/hooks/useReducedMotion";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUp } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";

gsap.registerPlugin(ScrollTrigger);

export function Footer() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const wordmarkWrapRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<SVGSVGElement>(null);

  const { data: health } = useQuery({
    queryKey: ["system", "health"],
    queryFn: () => api.getHealth(),
    staleTime: 60_000,
  });

  const { data: budget } = useQuery({
    queryKey: ["system", "budget"],
    queryFn: () => api.getBudget(),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (reduced || !wordmarkWrapRef.current || !fillRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        fillRef.current,
        { clipPath: "inset(0 100% 0 0)" },
        {
          clipPath: "inset(0 0% 0 0)",
          ease: "none",
          scrollTrigger: {
            trigger: wordmarkWrapRef.current,
            start: "top 92%",
            end: "bottom 85%",
            scrub: 0.6,
          },
        },
      );
    }, wordmarkWrapRef);
    return () => ctx.revert();
  }, [reduced]);

  const handleTryDemo = async () => {
    try {
      await api.demo();
      navigate("/app/new");
    } catch {
      navigate("/login");
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <footer className="no-print border-t border-line bg-surface mt-28">
      <div className="mx-auto max-w-[1200px] px-6 md:px-10 pt-16 pb-10">
        {/* Top CTA Band */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-14 border-b border-line">
          <div>
            <p className="micro-label text-ink-3 mb-2">READY WHEN YOU ARE</p>
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-ink">
              Scout your next role in <span className="font-accent-italic">minutes</span>.
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/signup"
              className="px-6 py-3 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors shadow-1"
            >
              Start scouting
            </Link>
            <button
              type="button"
              onClick={handleTryDemo}
              className="px-6 py-3 rounded-pill border border-line-strong text-sm font-medium text-ink hover:bg-surface-2 transition-colors"
            >
              Try the demo
            </button>
          </div>
        </div>

        {/* 4 Columns */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-14 text-sm">
          <div>
            <p className="micro-label text-ink-3 mb-4">Product</p>
            <ul className="space-y-2.5 text-ink-2">
              <li><Link to="/how-it-works" className="hover:text-ink">How it works</Link></li>
              <li><Link to="/security" className="hover:text-ink">Security & trust</Link></li>
              <li><Link to="/app/briefs/r_mock_clear_01" className="hover:text-ink">Sample brief</Link></li>
              <li><button type="button" onClick={handleTryDemo} className="hover:text-ink">Try demo</button></li>
            </ul>
          </div>
          <div>
            <p className="micro-label text-ink-3 mb-4">Resources</p>
            <ul className="space-y-2.5 text-ink-2">
              <li>
                <a
                  href="https://github.com/sakthijaw/joveo_jobapplication"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="hover:text-ink"
                >
                  GitHub Repository
                </a>
              </li>
              <li><Link to="/how-it-works#contract" className="hover:text-ink">API contract</Link></li>
              <li><Link to="/about" className="hover:text-ink">Engineering write-up</Link></li>
            </ul>
          </div>
          <div>
            <p className="micro-label text-ink-3 mb-4">Built with</p>
            <ul className="space-y-2.5 text-ink-2">
              <li>LangGraph & LangChain</li>
              <li>NVIDIA NIM</li>
              <li>Adzuna Jobs API</li>
              <li>MongoDB Atlas</li>
            </ul>
          </div>
          <div>
            <p className="micro-label text-ink-3 mb-4">Company</p>
            <ul className="space-y-2.5 text-ink-2">
              <li><Link to="/about" className="hover:text-ink">About SaVi</Link></li>
              <li><a href="mailto:hello@saviscout.app" className="hover:text-ink">Contact</a></li>
              <li><Link to="/security" className="hover:text-ink">Privacy</Link></li>
              <li><Link to="/security" className="hover:text-ink">Terms</Link></li>
            </ul>
          </div>
        </div>

        {/* Status line */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-10 text-xs font-mono text-ink-3">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block w-2 h-2 rounded-full"
              style={{ backgroundColor: health?.status === "ok" ? "var(--verified)" : "var(--pause)" }}
            />
            <span>{health?.status === "ok" ? "All systems normal" : "Checking system status"}</span>
            {budget && (
              <span className="px-2 py-0.5 rounded-pill border border-line bg-surface-2 text-ink-2">
                Adzuna: {budget.adzuna_mode} ({budget.calls_remaining}/{budget.calls_limit})
              </span>
            )}
          </div>
          <span>SAVI · Skills And Vacancy Intelligence</span>
        </div>

        {/* Giant Outlined Wordmark */}
        <div ref={wordmarkWrapRef} className="relative select-none overflow-hidden py-2">
          <svg viewBox="0 0 1100 180" className="w-full h-auto" aria-hidden="true">
            <text
              x="50%"
              y="142"
              textAnchor="middle"
              fill="none"
              stroke="var(--line-strong)"
              strokeWidth="1.4"
              style={{
                fontFamily: '"General Sans", sans-serif',
                fontSize: "148px",
                fontWeight: 600,
                letterSpacing: "-0.04em",
              }}
            >
              SaVi <tspan style={{ fontFamily: '"Instrument Serif", serif', fontStyle: "italic", fontWeight: 400 }}>Scout</tspan>
            </text>
          </svg>
          <svg
            ref={fillRef}
            viewBox="0 0 1100 180"
            className="w-full h-auto absolute inset-0 py-2"
            style={{ clipPath: reduced ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)" }}
            aria-hidden="true"
          >
            <text
              x="50%"
              y="142"
              textAnchor="middle"
              fill="var(--accent)"
              style={{
                fontFamily: '"General Sans", sans-serif',
                fontSize: "148px",
                fontWeight: 600,
                letterSpacing: "-0.04em",
              }}
            >
              SaVi <tspan style={{ fontFamily: '"Instrument Serif", serif', fontStyle: "italic", fontWeight: 400 }}>Scout</tspan>
            </text>
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-line text-xs text-ink-3">
          <span>© {new Date().getFullYear()} SaVi Scout. Every hiring insight, source-audited.</span>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider hover:text-ink transition-colors"
          >
            Back to top <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </footer>
  );
}
