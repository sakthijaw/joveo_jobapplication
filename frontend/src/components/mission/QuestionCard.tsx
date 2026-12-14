import { useFocusTrap } from "@/hooks/useFocusTrap";
import type { ClarifyQuestion } from "@/lib/schemas";
import { cn } from "@/lib/format";
import { AlertCircle, Loader2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

export function QuestionCard({
  round,
  context,
  questions,
  submitting,
  onSubmit,
}: {
  round: number;
  context: string;
  questions: ClarifyQuestion[];
  submitting: boolean;
  onSubmit: (answers: { question_id: string; answer: string }[]) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  useFocusTrap(formRef, true);
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const q of questions) {
      init[q.question_id] = "";
    }
    return init;
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const out = questions.map((q) => ({
      question_id: q.question_id,
      answer: (answers[q.question_id] || "").trim() || "any",
    }));
    onSubmit(out);
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-live="polite"
      className="relative overflow-hidden rounded-xl border border-line bg-pause-tint p-6 md:p-7 shadow-2"
    >
      {/* Amber 4px inset left stripe */}
      <div aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1 bg-pause" />

      <div className="flex items-center gap-2 text-pause mb-1.5">
        <AlertCircle className="w-4 h-4" strokeWidth={1.8} />
        <span className="micro-label">PAUSE 1 · ROUND {round}</span>
      </div>
      <h2 className="text-xl font-semibold text-ink mb-1">SAVI needs a quick answer</h2>
      <p className="text-sm text-ink-2 mb-6">{context}</p>

      <div className="space-y-6">
        {questions.map((q) => {
          const val = answers[q.question_id] ?? "";
          return (
            <div key={q.question_id} className="space-y-2.5">
              <div>
                <p className="text-sm font-semibold text-ink">{q.text}</p>
                <p className="text-xs text-ink-3 mt-0.5">{q.why}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                {q.options.map((opt) => {
                  const cleanOpt = opt.replace(" (same as last time)", "");
                  const active = val === opt || val === cleanOpt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.question_id]: cleanOpt }))}
                      className={cn(
                        "px-3.5 py-2 rounded-pill text-xs font-medium border transition-colors",
                        active
                          ? "bg-accent text-white border-accent shadow-1"
                          : "bg-surface-2 text-ink-2 border-line hover:border-line-strong hover:text-ink",
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {q.allow_free_text && (
                <input
                  aria-label={q.text}
                  type="text"
                  maxLength={120}
                  value={val}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.question_id]: e.target.value }))}
                  placeholder="Or type a specific answer..."
                  className="w-full rounded-md border border-line bg-surface-2 px-3 py-2 text-sm text-ink"
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 pt-4 border-t border-line flex justify-end">
        <button
          type="submit"
          disabled={submitting || questions.some(q => !answers[q.question_id]?.trim())}
          className="px-6 py-2.5 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Continue
        </button>
      </div>
    </form>
  );
}
