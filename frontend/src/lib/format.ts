import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

export function formatMoneySimple(amount: number | null, currency: string): string {
  if (amount === null || Number.isNaN(amount)) return "Not disclosed";
  const cur = currency.toUpperCase();
  const sym = cur === "INR" ? "₹" : cur === "GBP" ? "£" : cur === "EUR" ? "€" : "$";
  if (cur === "INR") {
    if (amount >= 100_000) return `${sym}${(amount / 100_000).toFixed(1)}L/yr`;
    return `${sym}${Math.round(amount / 1000)}K/yr`;
  }
  if (amount >= 1000) return `${sym}${Math.round(amount / 1000)}K/yr`;
  return `${sym}${Math.round(amount)}/yr`;
}

export function outlookStyle(label: string | null | undefined): {
  color: string;
  bg: string;
  border: string;
} {
  if (label === "Favourable") {
    return { color: "var(--out-fav)", bg: "var(--verified-tint)", border: "rgba(14,159,110,0.25)" };
  }
  if (label === "Hard to fill") {
    return { color: "var(--out-hard)", bg: "#FFF1EC", border: "rgba(194,65,12,0.25)" };
  }
  return { color: "var(--out-comp)", bg: "var(--accent-tint)", border: "rgba(67,56,202,0.25)" };
}

export function confidenceStyle(conf: "High" | "Medium" | "Low"): { color: string; bg: string } {
  if (conf === "High") return { color: "var(--conf-high)", bg: "var(--conf-high-bg)" };
  if (conf === "Medium") return { color: "var(--conf-med)", bg: "var(--conf-med-bg)" };
  return { color: "var(--conf-low)", bg: "var(--conf-low-bg)" };
}
