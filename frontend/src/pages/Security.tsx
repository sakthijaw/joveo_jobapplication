import { Footer } from "@/components/layout/Footer";
import { PillNavbar } from "@/components/layout/PillNavbar";

const ITEMS = [
  ["Transport & Headers", "Strict CSP, HSTS (prod), X-Frame-Options DENY, nosniff, Referrer-Policy, and locked Permissions-Policy."],
  ["Argon2id & JWT Sessions", "Passwords hashed with Argon2id defaults; sessions stored in HttpOnly SameSite=Lax cookies with token_version revocation."],
  ["CSRF Double-Submit", "Every mutating POST/PUT/DELETE route requires matching savi_csrf cookie and X-CSRF-Token header."],
  ["Account Lockout & Throttles", "5 failed logins in 15 minutes trigger a 423 lockout; slowapi enforces per-IP and per-user limits."],
  ["Ownership Enforcement", "Every run, resume, cancel, brief, and evidence query asserts run.user_id == current_user.id."],
  ["Prompt-Injection Neutraliser", "Adzuna snippets are HTML-stripped, truncated to 1,500 chars, injection-filtered, and fenced in <posting> tags."],
  ["Zero Unaudited Numbers", "LLMs emit {F#} fact IDs only; an 8-check deterministic verifier rejects raw digits before display."],
  ["Fair-Hiring Scrubber", "Recommendations and insights are scrubbed against age, gender, marital, religion, and nationality filters."],
];

export default function Security() {
  return (
    <div className="min-h-screen bg-bg">
      <PillNavbar variant="public" />
      <main className="mx-auto max-w-[1000px] px-6 md:px-10 pt-32 pb-20">
        <p className="micro-label text-ink-3 mb-3">SECURITY & TRUST</p>
        <h1 className="h1-title text-ink mb-5">
          Built like it handles <span className="font-accent-italic">real</span> data.
        </h1>
        <p className="text-lg text-ink-2 max-w-[54ch] mb-12">
          Defence-in-depth across authentication, job-posting untrusted text isolation, deterministic numerical verification, and secrets hygiene.
        </p>
        <div className="grid md:grid-cols-2 gap-5">
          {ITEMS.map(([title, body]) => (
            <div key={title} className="rounded-lg border border-line bg-surface p-6 shadow-1">
              <h2 className="text-base font-semibold text-ink mb-1.5">{title}</h2>
              <p className="text-sm text-ink-2 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
