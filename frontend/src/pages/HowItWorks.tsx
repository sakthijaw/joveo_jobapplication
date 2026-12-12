import { Footer } from "@/components/layout/Footer";
import { PillNavbar } from "@/components/layout/PillNavbar";
import { useState } from "react";

const STEPS = [
  { n: 1, plain: "Reading your request", tech: "intake", writes: "request, preferences" },
  { n: 2, plain: "Checking what's unclear", tech: "clarity_gate", writes: "clarity" },
  { n: 3, plain: "Asking you a quick question", tech: "clarify (interrupt)", writes: "qa_log, assumptions" },
  { n: 4, plain: "Planning the search", tech: "plan", writes: "plan" },
  { n: 5, plain: "Waiting for your OK", tech: "approve_plan (interrupt)", writes: "plan_approved" },
  { n: 6, plain: "Collecting job posts", tech: "fetch_agent + tools", writes: "raw_postings, api_calls" },
  { n: 7, plain: "Removing duplicates & noise", tech: "clean", writes: "postings, cleaning_stats" },
  { n: 8, plain: "Widening search if needed", tech: "broaden", writes: "retries, retry_count" },
  { n: 9, plain: "Reading job descriptions", tech: "dispatch -> extract_batch", writes: "extractions" },
  { n: 10, plain: "Crunching the numbers", tech: "compute_facts", writes: "facts, stats" },
  { n: 11, plain: "Writing your brief", tech: "write_brief", writes: "draft" },
  { n: 12, plain: "Fact-checking every number", tech: "verify_brief -> finalize", writes: "verification, brief" },
];

export default function HowItWorks() {
  const [zoomed, setZoomed] = useState(false);

  return (
    <div className="min-h-screen bg-bg">
      <PillNavbar variant="public" />
      <main className="mx-auto max-w-[1100px] px-6 md:px-10 pt-32 pb-20 dot-grid-bg">
        <p className="micro-label text-ink-3 mb-3">ARCHITECTURE</p>
        <h1 className="h1-title text-ink mb-5">
          Inside the <span className="font-accent-italic">SAVI</span> graph.
        </h1>
        <p className="text-lg text-ink-2 max-w-[54ch] mb-14">
          One LangGraph StateGraph reading and writing to a typed Evidence Blackboard, persisted after every node in MongoDB Atlas.
        </p>

        <div className="grid md:grid-cols-2 gap-5 mb-16">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-lg border border-line bg-surface p-5 shadow-1 flex gap-4">
              <span className="w-7 h-7 rounded-full bg-accent-tint text-accent font-mono text-xs flex items-center justify-center shrink-0">
                {s.n}
              </span>
              <div>
                <p className="font-semibold text-ink text-sm">{s.plain}</p>
                <p className="font-mono text-xs text-accent mt-0.5">{s.tech}</p>
                <p className="text-xs text-ink-3 mt-1.5">Writes: {s.writes}</p>
              </div>
            </div>
          ))}
        </div>

        <div id="contract" className="rounded-xl border border-line bg-surface p-6 md:p-8 shadow-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="micro-label text-ink-3">WORKFLOW DIAGRAM</p>
              <h2 className="text-xl font-semibold text-ink">End-to-End Agent Flow</h2>
            </div>
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="px-3.5 py-1.5 rounded-pill border border-line text-xs font-mono text-ink-2 hover:text-ink"
            >
              {zoomed ? "Reset size" : "Zoom"}
            </button>
          </div>
          <img
            src="/workflow.png"
            alt="SaVi Scout end-to-end LangGraph workflow diagram"
            onClick={() => setZoomed((z) => !z)}
            className={`w-full rounded-md border border-line cursor-pointer transition-transform duration-300 ${
              zoomed ? "scale-105" : ""
            }`}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
