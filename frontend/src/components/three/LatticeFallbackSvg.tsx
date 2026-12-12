export function LatticeFallbackSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 460"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="saviGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#4338CA" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#4338CA" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="380" cy="220" r="210" fill="url(#saviGlow)" />
      {/* Sparse raw posting dots */}
      {Array.from({ length: 42 }).map((_, i) => {
        const x = 110 + ((i * 67) % 440);
        const y = 60 + ((i * 53) % 340);
        const isIndigo = i % 5 === 0;
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={isIndigo ? 2.6 : 1.7}
            fill={isIndigo ? "#4338CA" : "#0E0E12"}
            opacity={isIndigo ? 0.55 : 0.18}
          />
        );
      })}
      {/* Lattice connection lines */}
      <path
        d="M170 280 L260 220 L350 245 L440 165 L510 190"
        stroke="#4338CA"
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />
      <path
        d="M200 150 L260 220 L330 130 L440 165"
        stroke="#0E0E12"
        strokeOpacity="0.12"
        strokeWidth="1"
      />
      {/* Floating Brief Card */}
      <rect
        x="295"
        y="120"
        width="250"
        height="170"
        rx="18"
        fill="#FFFFFF"
        fillOpacity="0.92"
        stroke="#D6D3CB"
      />
      <rect x="319" y="146" width="84" height="20" rx="10" fill="#EEF0FF" />
      <text x="331" y="160" fill="#4338CA" fontSize="10" fontFamily="JetBrains Mono, monospace">
        VERIFIED F7
      </text>
      <circle cx="515" cy="156" r="10" fill="#E6F7F0" />
      <path d="M510 156 L514 160 L521 152" stroke="#0E9F6E" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="319" y="184" width="180" height="10" rx="5" fill="#0E0E12" opacity="0.82" />
      <rect x="319" y="204" width="140" height="8" rx="4" fill="#8A8A96" opacity="0.45" />
      <rect x="319" y="232" width="60" height="32" rx="8" fill="#F3F2EE" />
      <rect x="389" y="232" width="60" height="32" rx="8" fill="#F3F2EE" />
      <rect x="459" y="232" width="60" height="32" rx="8" fill="#E6F7F0" />
    </svg>
  );
}
