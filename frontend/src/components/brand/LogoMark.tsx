import { useId } from "react";
export const logoDots = Array.from({ length: 11 }, (_, i) => {
  const a = (-35 - i * 23.5) * Math.PI / 180;
  return { x: 24 + 11.5 * Math.cos(a), y: 14 + 11.5 * Math.sin(a) };
});
export function LogoMark({ size = 32, small = size <= 20, className = "" }: { size?: number; small?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const dots = small ? logoDots.filter((_, i) => i % 2 === 0 && i < 10) : logoDots;
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <defs><mask id={id}><rect width="48" height="48" fill="white"/><circle cx="32.15" cy="39.8" r="4.5" fill="black"/></mask></defs>
    <g fill="#4338CA">{dots.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={small ? 2.8 : 2.3}/>)}</g>
    <path d="M24 25.5 A11.5 10 0 1 1 12.5 35.5" stroke="#4338CA" strokeWidth="4.6" strokeLinecap="round" mask={`url(#${id})`}/>
    <circle cx="32.15" cy="39.8" r="2.5" fill="#10A37F"/>
  </svg>;
}
export function LogoMarkSmall({ size = 20 }: { size?: number }) { return <LogoMark size={size} small/>; }
export function OrbitSpinner({ size = 32, className = "" }: { size?: number; className?: string }) {
  return <svg viewBox="0 0 48 48" width={size} height={size} fill="none" aria-hidden="true" className={`orbit-spinner ${className}`}>
    <path d="M36 12 A17 17 0 1 1 12 36" stroke="#4338CA" strokeWidth="2.6" strokeLinecap="round"/>
    {Array.from({ length: 13 }, (_, i) => { const a = (135 + i * 17) * Math.PI / 180; return <circle key={i} cx={24 + 17 * Math.cos(a)} cy={24 + 17 * Math.sin(a)} r={0.55 + i * 0.07} fill="#4338CA"/>; })}
    <path d="M39 5 Q39 10 44 10 Q39 10 39 15 Q39 10 34 10 Q39 10 39 5" fill="#10A37F"/>
  </svg>;
}
