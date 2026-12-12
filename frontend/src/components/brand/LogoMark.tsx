export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="var(--ink)" />
      {/* 3x3 lattice: 4 dots form upward verified check path, top-right is Proof Mint */}
      <circle cx="8" cy="8" r="1.35" fill="var(--ink-3)" opacity="0.45" />
      <circle cx="14" cy="8" r="1.35" fill="var(--ink-3)" opacity="0.45" />
      <circle cx="20" cy="8.5" r="2.2" fill="var(--verified)" />

      <circle cx="8" cy="14.5" r="1.95" fill="#6366F1" />
      <circle cx="14" cy="14" r="1.35" fill="var(--ink-3)" opacity="0.45" />
      <circle cx="16.5" cy="13.5" r="1.95" fill="#6366F1" />

      <circle cx="8" cy="20" r="1.35" fill="var(--ink-3)" opacity="0.45" />
      <circle cx="12" cy="19.5" r="1.95" fill="#6366F1" />
      <circle cx="20" cy="20" r="1.35" fill="var(--ink-3)" opacity="0.45" />
    </svg>
  );
}
