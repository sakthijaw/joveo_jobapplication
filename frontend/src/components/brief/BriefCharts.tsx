import type { MarketBrief } from "@/lib/schemas";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function BriefCharts({ brief }: { brief: MarketBrief }) {
  const skillsData = brief.recommendations.lead_skills.map((sk) => ({
    name: sk.skill,
    share: sk.share_pct,
    n: sk.n,
  }));

  const signalData = Object.entries(brief.hiring_outlook.signals).map(([k, v]) => ({
    signal: k.replace("_", " "),
    score: Math.round(v),
  }));

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="rounded-xl border border-line bg-surface p-6 shadow-1">
        <p className="micro-label text-ink-3 mb-1">TOP SKILLS SHARE (%)</p>
        <h3 className="text-base font-semibold text-ink mb-4">Lead skills across analysed postings</h3>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={skillsData} layout="vertical" margin={{ left: 10, right: 20 }}>
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#8A8A96" }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "#0E0E12" }} />
              <Tooltip />
              <Bar dataKey="share" fill="#4338CA" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6 shadow-1">
        <p className="micro-label text-ink-3 mb-1">OUTLOOK SIGNALS (0–100)</p>
        <h3 className="text-base font-semibold text-ink mb-4">Demand-side competition drivers</h3>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={signalData} margin={{ left: 0, right: 16 }}>
              <XAxis dataKey="signal" tick={{ fontSize: 11, fill: "#0E0E12" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#8A8A96" }} />
              <Tooltip />
              <Bar dataKey="score" fill="#4338CA" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
