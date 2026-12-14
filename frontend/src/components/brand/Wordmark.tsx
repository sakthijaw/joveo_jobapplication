import { LogoMark } from "./LogoMark";
export function Wordmark({ className = "", showMark = true, size = "md" }: { className?: string; showMark?: boolean; size?: "sm" | "md" | "lg" }) {
  return <span className={`brand-lockup ${size} ${className}`}>
    {showMark && <LogoMark size={size === "lg" ? 48 : size === "sm" ? 24 : 32}/>}
    <span className="brand-name"><strong>SaVi</strong><em> Scout</em></span>
  </span>;
}
export function LogoLockup({ stacked = false }: { stacked?: boolean }) {
  return <span className={stacked ? "brand-stacked" : ""}><Wordmark size="lg"/></span>;
}
