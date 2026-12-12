import { LogoMark } from "@/components/brand/LogoMark";
import { cn } from "@/lib/format";

export function Wordmark({
  className,
  showMark = true,
  size = "md",
}: {
  className?: string;
  showMark?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const textSize =
    size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-[18px]";
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {showMark && <LogoMark size={size === "lg" ? 28 : size === "sm" ? 20 : 24} />}
      <span className={cn("tracking-[-0.03em] leading-none text-ink", textSize)}>
        <span className="font-semibold">SaVi</span>{" "}
        <span className="font-accent-italic font-normal">Scout</span>
      </span>
    </span>
  );
}
