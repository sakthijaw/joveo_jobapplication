import {
  CountUp,
  DecryptedText,
  LogoLoop,
  Magnet,
  RevealOnScroll,
  RotatingText,
  SplitText,
  SpotlightCard,
} from "@/components/fx/Effects";
import { LatticeFallbackSvg } from "@/components/three/LatticeFallbackSvg";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Check,
  Database,
  Eye,
  FileLock2,
  Gauge,
  GitBranch,
  KeyRound,
  Lock,
  Scale,
  ScanSearch,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

gsap.registerPlugin(ScrollTrigger);

const LazyEvidenceLattice = lazy(() => import("@/components/three/EvidenceLattice"));

const STATIONS = [
  { id: "Ask", desc: "Vague request? SAVI asks 1–3 sharp questions and waits for you." },
  { id: "Plan", desc: "It drafts the search plan. You approve or edit it." },
  { id: "Collect", desc: "It calls the jobs API itself and caches every result." },
  { id: "Clean", desc: "Duplicates and look-alike jobs are removed." },
  { id: "Count", desc: "Python, not the LLM, computes every number." },
  { id: "Check", desc: "A fact-checker verifies every figure before you see it." },
];

const SECURITY_GUARDS = [
  { icon: Lock, title: "HttpOnly JWT cookies", desc: "Sessions stay out of JS; token versioning revokes instantly." },
  { icon: ShieldCheck, title: "Double-submit CSRF", desc: "Every mutating route enforces constant-time header checks." },
  { icon: KeyRound, title: "Argon2id + lockout", desc: "Adaptive password hashing with 15-min lockout after 5 failures." },
  { icon: Gauge, title: "Rate limits & budget", desc: "Per-route slowapi throttles and atomic Adzuna quota ledger." },
  { icon: FileLock2, title: "Owner-scoped threads", desc: "Every read and resume verifies run.user_id == current_user." },
  { icon: ScanSearch, title: "Injection neutraliser", desc: "Job snippets are HTML-stripped, fenced, and never obeyed." },
  { icon: Scale, title: "Fair-hiring filter", desc: "Deterministic scrubber strips discriminatory criteria." },
  { icon: Eye, title: "Zero stray digits", desc: "8-check verifier ensures every number comes from a Fact ID." },
  { icon: Database, title: "Isolated Store memory", desc: "Per-user MongoDBStore namespaces, wipeable in one click." },
  { icon: Timer, title: "Run & tool caps", desc: "Hard bounds on LLM calls, pages, tool loops, and runtime." },
  { icon: GitBranch, title: "Secret-scanned repo", desc: "Pre-commit and CI scanners block env files, keys, and PDFs." },
];

export function HeroAndLatticeStory() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [activeStation, setActiveStation] = useState(0);
  const [scrolledOnce, setScrolledOnce] = useState(false);

  const webglSupported = (() => {
    if (typeof window === "undefined") return false;
    try {
      const c = document.createElement("canvas");
      return Boolean(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 40) setScrolledOnce(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (reduced || !wrapperRef.current) return;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrapperRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.4,
        onUpdate: (self) => {
          progressRef.current = self.progress;
          const idx = Math.min(STATIONS.length - 1, Math.floor(self.progress * STATIONS.length));
          setActiveStation(idx);
        },
      });
    }, wrapperRef);
    return () => ctx.revert();
  }, [reduced]);

  const handleDemo = async () => {
    try {
      await api.demo();
      navigate("/app/new");
    } catch {
      navigate("/login");
    }
  };

  return (
    <section ref={wrapperRef} id="product" className="relative">
      {/* Persistent Sticky 3D Backdrop across Hero + How-it-works story */}
      <div className="pointer-events-none sticky top-0 h-screen w-full overflow-hidden">
        <div className="absolute inset-0 md:left-[38%] flex items-center justify-center opacity-95">
          {!reduced && webglSupported ? (
            <Suspense fallback={<LatticeFallbackSvg className="w-[90%] max-w-[640px]" />}>
              <LazyEvidenceLattice progressRef={progressRef} />
            </Suspense>
          ) : (
            <LatticeFallbackSvg className="w-[90%] max-w-[640px]" />
          )}
        </div>
      </div>

      {/* Hero Foreground (pulled up over first viewport of sticky wrapper) */}
      <div className="relative z-10 -mt-[100vh] min-h-screen flex items-center">
        <div className="mx-auto w-full max-w-[1200px] px-6 md:px-10 pt-28 pb-16">
          <div className="max-w-[660px]">
            <p className="micro-label text-ink-3 mb-5">
              AI TALENT MARKET AGENT · LANGGRAPH + NVIDIA NIM
            </p>
            <h1 className="display-title text-ink mb-6">
              <SplitText text="Know the talent market before you post the job." italicWord="before" />
            </h1>
            <div className="inline-flex items-center gap-2 mb-6">
              <span className="w-2 h-2 rounded-full bg-verified" />
              <span className="micro-label text-ink-2">EVERY HIRING INSIGHT, SOURCE-AUDITED.</span>
            </div>
            <p className="text-[19px] leading-[1.6] text-ink-2 max-w-[46ch] mb-8">
              SaVi reads real job postings, asks you what it needs, and hands you a market brief where every number links back to its source.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 mb-7">
              <Magnet strength={0.18}>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-pill bg-accent text-white font-medium text-sm hover:bg-accent-hover transition-colors shadow-2"
                >
                  Start scouting <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
              </Magnet>
              <button
                type="button"
                onClick={handleDemo}
                className="group inline-flex items-center gap-2 px-6 py-3.5 rounded-pill border border-line-strong bg-surface/85 text-ink font-medium text-sm hover:bg-surface transition-colors"
              >
                Try the demo
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" strokeWidth={1.5} />
              </button>
            </div>

            <div className="inline-flex items-center gap-2.5 rounded-pill border border-line bg-surface/90 px-4 py-2 text-xs font-mono text-ink-2 shadow-1 mb-5">
              <span className="text-ink-3">Query:</span>
              <RotatingText
                items={[
                  "Data Analyst · Bangalore",
                  "Engineer · Texas",
                  "Nurse · London",
                  "DevOps Engineer · Pune",
                ]}
                className="text-accent font-medium min-w-[190px]"
              />
            </div>

            <p className="text-xs font-mono text-ink-3">
              Real postings from Adzuna · Every figure fact-checked · You approve the plan
            </p>
          </div>

          {!scrolledOnce && (
            <div className="hidden md:flex flex-col items-center gap-2 mt-14 w-fit" aria-hidden="true">
              <div className="w-px h-8 bg-line-strong overflow-hidden relative">
                <div className="w-full h-4 bg-accent animate-bounce" />
              </div>
              <span className="micro-label text-[10px] text-ink-3">Scroll</span>
            </div>
          )}
        </div>
      </div>

      {/* Story stations over sticky 3D canvas */}
      <div className="relative z-10 mx-auto max-w-[1200px] px-6 md:px-10 py-24 md:py-36">
        <div className="max-w-[460px] rounded-xl border border-line bg-surface/92 backdrop-blur-md p-6 md:p-8 shadow-2 dot-grid-bg">
          <p className="micro-label text-ink-3 mb-4">HOW SAVI WORKS</p>
          <div className="space-y-5">
            {STATIONS.map((st, idx) => {
              const active = idx === activeStation;
              const done = idx < activeStation;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStation(idx)}
                  className={cn(
                    "w-full text-left flex gap-3.5 items-start rounded-md p-2.5 transition-colors",
                    active ? "bg-accent-tint/70" : "hover:bg-surface-2/60",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono shrink-0 border",
                      done
                        ? "bg-verified-tint border-verified text-verified"
                        : active
                          ? "bg-accent text-white border-accent"
                          : "bg-surface border-line-strong text-ink-3",
                    )}
                  >
                    {done ? <Check className="w-3.5 h-3.5" strokeWidth={2} /> : idx + 1}
                  </span>
                  <div>
                    <p className={cn("text-sm font-semibold", active ? "text-ink" : "text-ink-2")}>{st.id}</p>
                    <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">{st.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProblemSection() {
  return (
    <section className="mx-auto max-w-[1200px] px-6 md:px-10 py-24 md:py-36">
      <RevealOnScroll>
        <p className="micro-label text-ink-3 mb-3">THE PROBLEM</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <h2 className="h2-title text-ink max-w-[18ch]">
            Every campaign starts with the same three questions.
          </h2>
          <div className="rounded-lg border border-line bg-surface px-6 py-4 shadow-1 flex items-center gap-4">
            <div>
              <p className="micro-label text-ink-3">Hours per role</p>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-2xl font-mono text-ink-3 line-through">4 h</span>
                <span className="text-3xl font-semibold text-accent">
                  <CountUp from={240} to={4} suffix=" min" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </RevealOnScroll>

      <div className="grid md:grid-cols-3 gap-6">
        {[
          {
            n: "01",
            q: "How competitive is this role here?",
            a: "Counts deduplicated openings, employer spread, recent velocity, and reposts.",
          },
          {
            n: "02",
            q: "What should we pay?",
            a: "Normalises hourly, monthly, and annual pay while excluding Adzuna estimates.",
          },
          {
            n: "03",
            q: "Which skills should the ad lead with?",
            a: "Canonicalises aliases once per posting so job descriptions mirror real demand.",
          },
        ].map((card, i) => (
          <RevealOnScroll key={card.n} delay={i * 0.08}>
            <SpotlightCard className="h-full">
              <span className="micro-label text-accent">{card.n}</span>
              <h3 className="text-xl font-medium text-ink mt-3 mb-2">{card.q}</h3>
              <p className="text-sm text-ink-2 leading-relaxed">{card.a}</p>
            </SpotlightCard>
          </RevealOnScroll>
        ))}
      </div>
    </section>
  );
}

export function NeverGuessesSection() {
  const [reveal, setReveal] = useState(false);
  const [hoverFact, setHoverFact] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setReveal(true);
      },
      { threshold: 0.4 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section ref={ref} className="mx-auto max-w-[1200px] px-6 md:px-10 py-24 md:py-32">
      <RevealOnScroll>
        <p className="micro-label text-ink-3 mb-3">ZERO HALLUCINATED STATS</p>
        <h2 className="h2-title text-ink mb-10">
          Every number, <span className="font-accent-italic">verified</span>.
        </h2>

        <div className="relative rounded-xl border border-line bg-surface p-8 md:p-12 shadow-2">
          <p className="text-xl md:text-3xl leading-[1.6] text-ink font-normal max-w-[42ch]">
            Median pay for Data Analysts in Bangalore is{" "}
            <span
              className="relative inline-flex items-center gap-1.5 rounded-pill border border-accent/25 bg-accent-tint px-3 py-0.5 text-accent font-mono text-[0.82em] cursor-pointer"
              onMouseEnter={() => setHoverFact(true)}
              onMouseLeave={() => setHoverFact(false)}
            >
              <DecryptedText text={reveal ? "₹12.8L" : "{F7}"} reveal={reveal} />
              {reveal && <Check className="w-4 h-4 text-verified" strokeWidth={2.5} />}
              {hoverFact && (
                <span className="absolute left-0 top-full mt-2 z-20 w-72 rounded-md border border-line bg-surface p-3 text-xs text-ink shadow-3">
                  <span className="block font-mono text-accent font-medium mb-1">
                    Fact F7 · 64 disclosed salaries
                  </span>
                  <span className="block text-ink-2">
                    Computed with NumPy median on non-predicted postings. Click any insight in the brief to audit source ads.
                  </span>
                </span>
              )}
            </span>
            , based on{" "}
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-accent/25 bg-accent-tint px-3 py-0.5 text-accent font-mono text-[0.82em]">
              <DecryptedText text={reveal ? "64" : "{F5}"} reveal={reveal} />
              {reveal && <Check className="w-4 h-4 text-verified" strokeWidth={2.5} />}
            </span>{" "}
            disclosed salaries.
          </p>

          <p className="text-sm font-mono text-ink-3 mt-6">
            The LLM writes words. Python computes numbers. A verifier checks both.
          </p>
        </div>
      </RevealOnScroll>
    </section>
  );
}

export function InControlAndPreviewSection() {
  const [selectedRole, setSelectedRole] = useState("Software Engineer");
  const [dualMode, setDualMode] = useState<"simple" | "technical">("simple");

  return (
    <section className="mx-auto max-w-[1200px] px-6 md:px-10 py-24 md:py-32 space-y-28">
      {/* 7.6 Two pauses */}
      <div className="grid lg:grid-cols-2 gap-10 items-center">
        <RevealOnScroll>
          <p className="micro-label text-ink-3 mb-3">HUMAN IN THE LOOP</p>
          <h2 className="h2-title text-ink mb-4">
            You stay in <span className="font-accent-italic">control</span>.
          </h2>
          <p className="text-base text-ink-2 leading-relaxed max-w-[44ch]">
            Two deliberate pauses. Nothing is fetched until you approve the plan—and if you return later, SAVI remembers your role and currency preferences.
          </p>
        </RevealOnScroll>

        <RevealOnScroll delay={0.1} className="space-y-4">
          <div className="rounded-lg border border-line bg-surface p-5 shadow-1 relative overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-pause" />
            <p className="micro-label text-pause mb-1.5">PAUSE 1 · CLARIFY</p>
            <p className="text-sm font-medium text-ink mb-3">Which kind of engineer do you mean?</p>
            <div className="flex flex-wrap gap-2">
              {["Software Engineer", "Data Engineer", "Civil Engineer"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedRole(opt)}
                  className={cn(
                    "px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors",
                    selectedRole === opt
                      ? "bg-accent text-white border-accent"
                      : "bg-surface-2 text-ink-2 border-line hover:text-ink",
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-line bg-surface p-5 shadow-1">
            <div className="flex items-center justify-between mb-2">
              <span className="micro-label text-accent">PAUSE 2 · APPROVE PLAN</span>
              <span className="font-mono text-[11px] text-ink-3">30d · 120 target</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {[selectedRole, "Backend Developer"].map((v) => (
                <span key={v} className="px-2.5 py-1 rounded-pill bg-accent-tint text-accent text-xs font-medium">
                  {v}
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-pill bg-accent text-white text-xs font-medium">
              Approve plan <Check className="w-3.5 h-3.5" />
            </span>
          </div>
        </RevealOnScroll>
      </div>

      {/* 7.7 Brief Bento preview */}
      <div>
        <RevealOnScroll>
          <p className="micro-label text-ink-3 mb-3">THE OUTPUT</p>
          <h2 className="h2-title text-ink mb-8">
            The brief, <span className="font-accent-italic">previewed</span>.
          </h2>
        </RevealOnScroll>

        <div className="grid md:grid-cols-3 gap-5">
          <div className="rounded-lg border border-line bg-surface p-6 shadow-1 hover:-translate-y-0.5 transition-transform">
            <p className="micro-label text-ink-3 mb-2">HIRING OUTLOOK</p>
            <span className="inline-block px-3 py-1 rounded-pill text-xs font-medium bg-accent-tint text-accent mb-3">
              Competitive · 61/100
            </span>
            <p className="text-sm text-ink-2">Broad employer spread across 47 verified local openings.</p>
          </div>
          <div className="rounded-lg border border-line bg-surface p-6 shadow-1 hover:-translate-y-0.5 transition-transform">
            <p className="micro-label text-ink-3 mb-2">SALARY BAND (P25–P75)</p>
            <p className="text-2xl font-semibold text-ink tabular-nums">₹11.0L – ₹18.2L</p>
            <div className="mt-3 h-2 rounded-pill bg-surface-2 overflow-hidden">
              <div className="h-full w-2/3 bg-accent rounded-pill ml-[15%]" />
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-6 shadow-1 hover:-translate-y-0.5 transition-transform">
            <p className="micro-label text-ink-3 mb-2">TOP LEAD SKILLS</p>
            <div className="space-y-2 text-xs">
              {[
                { s: "SQL", pct: 74 },
                { s: "Python", pct: 58 },
                { s: "Power BI", pct: 42 },
              ].map((row) => (
                <div key={row.s} className="flex items-center gap-2">
                  <span className="w-16 text-ink-2">{row.s}</span>
                  <div className="flex-1 h-1.5 rounded-pill bg-surface-2">
                    <div className="h-full rounded-pill bg-accent" style={{ width: `${row.pct}%` }} />
                  </div>
                  <span className="font-mono text-ink-3 tabular-nums">{row.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 7.8 Simple vs Technical toggle */}
      <RevealOnScroll>
        <div className="rounded-xl border border-line bg-surface p-6 md:p-8 shadow-1 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="micro-label text-ink-3 mb-2">DUAL AUDIENCE</p>
            <h3 className="text-2xl font-semibold text-ink mb-2">Built for HR, open for engineers.</h3>
            <p className="text-sm text-ink-2">
              {dualMode === "simple"
                ? "Collecting job posts · 214 found across verified employers"
                : "fetch_agent → search_jobs(what='Data Analyst', page=3) · cache hit"}
            </p>
          </div>
          <div className="inline-flex rounded-pill border border-line bg-surface-2 p-1 self-start">
            {(["simple", "technical"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDualMode(m)}
                className={cn(
                  "px-4 py-1.5 rounded-pill text-xs font-mono uppercase tracking-wider transition-colors",
                  dualMode === m ? "bg-surface text-ink shadow-1" : "text-ink-3 hover:text-ink",
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </RevealOnScroll>
    </section>
  );
}

export function SecurityBuiltWithAndCtaSection() {
  return (
    <>
      <section className="mx-auto max-w-[1200px] px-6 md:px-10 py-20">
        <RevealOnScroll>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="micro-label text-ink-3 mb-2">SECURITY & TRUST</p>
              <h2 className="h2-title text-ink">Built like it handles real data.</h2>
            </div>
            <Link to="/security" className="text-sm font-medium text-accent hover:underline">
              Read the security notes →
            </Link>
          </div>
        </RevealOnScroll>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SECURITY_GUARDS.map((g, idx) => {
            const Icon = g.icon;
            return (
              <RevealOnScroll key={g.title} delay={idx * 0.03}>
                <div className="rounded-md border border-line bg-surface p-4 flex items-start gap-3">
                  <Icon className="w-4 h-4 text-accent mt-0.5 shrink-0" strokeWidth={1.5} />
                  <div>
                    <p className="text-sm font-medium text-ink">{g.title}</p>
                    <p className="text-xs text-ink-2 mt-0.5">{g.desc}</p>
                  </div>
                </div>
              </RevealOnScroll>
            );
          })}
        </div>
      </section>

      <section className="py-10">
        <LogoLoop
          items={[
            "LangGraph",
            "LangChain",
            "NVIDIA NIM",
            "Adzuna",
            "MongoDB Atlas",
            "FastAPI",
            "React",
            "Three.js",
          ]}
        />
      </section>

      <section className="mx-auto max-w-[1200px] px-6 md:px-10 py-24 text-center relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-64 mx-auto max-w-xl rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(67,56,202,0.11), transparent 70%)" }}
        />
        <RevealOnScroll>
          <h2 className="display-title text-ink mb-6 relative">
            Scout <span className="font-accent-italic">smarter</span>.
          </h2>
          <div className="flex justify-center gap-3 relative">
            <Link
              to="/signup"
              className="px-7 py-3.5 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors shadow-2"
            >
              Start scouting
            </Link>
            <Link
              to="/how-it-works"
              className="px-7 py-3.5 rounded-pill border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-2 transition-colors"
            >
              How it works
            </Link>
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
