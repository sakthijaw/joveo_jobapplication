import { Footer } from "@/components/layout/Footer";
import { PillNavbar } from "@/components/layout/PillNavbar";

export default function About() {
  return (
    <div className="min-h-screen bg-bg">
      <PillNavbar variant="public" />
      <main className="mx-auto max-w-[920px] px-6 md:px-10 pt-32 pb-20 space-y-12">
        <div>
          <p className="micro-label text-ink-3 mb-3">ABOUT SAVI SCOUT</p>
          <h1 className="h1-title text-ink mb-5">
            <span className="text-accent">S</span>kills <span className="text-accent">A</span>nd{" "}
            <span className="text-accent">V</span>acancy <span className="text-accent">I</span>ntelligence.
          </h1>
          <p className="text-lg text-ink-2 leading-relaxed">
            Recruitment marketing teams answer the same three client questions before every hiring campaign: competition, pay, and lead skills. SaVi Scout automates that research in minutes while keeping every statistic traceable to source postings.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            ["Evidence first", "Python computes every metric; the LLM only writes narrative around {F#} fact slots."],
            ["Human in the loop", "Two explicit LangGraph interrupts keep recruiters in charge of clarification and search plans."],
            ["Honest uncertainty", "Thin evidence is tagged Low confidence and marked directional only—never padded."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-lg border border-line bg-surface p-5 shadow-1">
              <h2 className="font-semibold text-ink mb-1.5">{t}</h2>
              <p className="text-sm text-ink-2">{d}</p>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-line bg-surface p-6 shadow-1">
          <h2 className="text-lg font-semibold text-ink mb-3">Limitations we are honest about</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-ink-2">
            <li>Adzuna job descriptions are truncated snippets, so skill counts measure snippet coverage.</li>
            <li>The Hiring Outlook score is a demand-side proxy (volume, freshness, employer spread, reposts), not candidate supply.</li>
            <li>Postings without stated pay periods rely on currency-specific magnitude thresholds recorded in run assumptions.</li>
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
}
