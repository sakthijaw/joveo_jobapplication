import { PillNavbar } from "@/components/layout/PillNavbar";
import { LatticeFallbackSvg } from "@/components/three/LatticeFallbackSvg";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <PillNavbar variant="public" />
      <main className="flex-1 flex flex-col items-center justify-center px-6 pt-28 pb-16 text-center">
        <LatticeFallbackSvg className="w-72 mb-6 opacity-80" />
        <p className="micro-label text-ink-3 mb-2">404</p>
        <h1 className="h2-title text-ink mb-3">Page not found</h1>
        <p className="text-sm text-ink-2 mb-6">The route you requested is outside the evidence graph.</p>
        <Link
          to="/"
          className="px-6 py-3 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
        >
          Back home
        </Link>
      </main>
    </div>
  );
}
