import type { SVGProps } from "react";
import { PortraitDefs } from "./UnitPortrait";

/**
 * The app's own object icons: small lit things rather than outlines, all with
 * the light coming from the top left. Their paints live once in GlyphDefs,
 * which must be on the page and never hidden with display:none.
 */
type P = SVGProps<SVGSVGElement>;
const g = (p: P): P => ({ width: 28, height: 28, viewBox: "0 0 32 32", fill: "none", "aria-hidden": true, ...p, className: `glyph ${p.className ?? ""}` });
const Floor = ({ w = 9, y = 28.4 }: { w?: number; y?: number }) => <ellipse cx="18" cy={y + 0.4} rx={w + 1.5} ry="2" fill="url(#gl-contact)" />;

export function GlyphDefs() {
  const lg = (id: string, stops: [number, string][], v: [number, number, number, number] = [0, 0, 0.35, 1]) => (
    <linearGradient id={id} x1={v[0]} y1={v[1]} x2={v[2]} y2={v[3]}>{stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
  );
  return (
    <svg width="0" height="0" aria-hidden style={{ position: "absolute" }} focusable="false">
      <defs>
        {lg("gl-brass", [[0, "#ffe9ae"], [0.35, "#e2b04c"], [0.7, "#b37a22"], [1, "#d9a648"]])}
        {lg("gl-brass-d", [[0, "#c58c2e"], [1, "#6f4511"]])}
        {lg("gl-enamel", [[0, "#9a7df0"], [0.45, "#6243c4"], [1, "#371f86"]])}
        {lg("gl-enamel-d", [[0, "#4a2fa3"], [1, "#22125c"]])}
        {lg("gl-steel", [[0, "#ffffff"], [0.35, "#c4cad8"], [0.65, "#8790a6"], [1, "#bcc3d2"]])}
        {lg("gl-steel-d", [[0, "#7c859b"], [1, "#424a5f"]])}
        {lg("gl-paper", [[0, "#ffffff"], [1, "#dcd8ea"]])}
        {lg("gl-hide", [[0, "#c98a50"], [0.45, "#8d4f22"], [1, "#54290d"]])}
        {lg("gl-water", [[0, "#bff0ff"], [0.4, "#4fb4ea"], [1, "#1a5fb0"]])}
        {lg("gl-green", [[0, "#7be3b6"], [1, "#14754f"]])}
        {[["paid", "var(--paid)"], ["owed", "color-mix(in srgb, var(--owe) 42%, var(--surface))"]].map(([k, c]) => (
          <linearGradient key={k} id={`gl-bar-${k}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: `color-mix(in srgb, ${c} 88%, #fff)` }} /><stop offset="0.22" style={{ stopColor: `color-mix(in srgb, ${c} 74%, #fff)` }} />
            <stop offset="0.5" style={{ stopColor: c }} /><stop offset="1" style={{ stopColor: `color-mix(in srgb, ${c} 80%, #0a0420)` }} />
          </linearGradient>
        ))}
        <linearGradient id="sr-paid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--col-a)" }} /><stop offset="0.3" style={{ stopColor: "var(--col-b)" }} /><stop offset="1" style={{ stopColor: "var(--col-c)" }} /></linearGradient>
        <linearGradient id="sr-line" gradientUnits="userSpaceOnUse" x1="30" y1="0" x2="690" y2="0"><stop offset="0" stopColor="#7be3d0" /><stop offset="0.5" stopColor="#8f77f0" /><stop offset="1" stopColor="#f0a2d8" /></linearGradient>
        <linearGradient id="sr-owed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffc9c1" /><stop offset="1" stopColor="#e08a83" /></linearGradient>
        <PortraitDefs />
        {lg("gl-stone", [[0, "#f4ede3"], [1, "#c3b4a2"]])}
        <linearGradient id="gl-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <radialGradient id="gl-contact"><stop offset="0" stopColor="#1a1040" stopOpacity="0.38" /><stop offset="1" stopColor="#1a1040" stopOpacity="0" /></radialGradient>
        <radialGradient id="gl-lamp" cx="0.5" cy="0.4"><stop offset="0" stopColor="#fff6cf" /><stop offset="1" stopColor="#ffc04d" /></radialGradient>
      </defs>
    </svg>
  );
}

export const GlyphBuilding = (p: P) => (
  <svg {...g(p)}><Floor w={12} />
    <path d="M21 9.5 26 12v16h-5z" fill="#a08f7c" /><path d="M6 6.500 21 4.500V28H6z" fill="url(#gl-stone)" />
    <path d="M5 6.200 21.800 4v2.200L5 8.300z" fill="url(#gl-enamel)" />
    {[10.5, 15.5, 20.5].map((y, r) => [8.2, 12.4, 16.6].map((x, c) => <rect key={`${y}${x}`} x={x} y={y - c * 0.35} width="2.8" height="3.3" rx="0.4" fill={(r + c) % 3 === 1 ? "#4a3d78" : "url(#gl-lamp)"} />))}
    <path d="M11.700 28v-3h3.600v3z" fill="url(#gl-enamel-d)" /><path d="M6 6.500 8 6.200V28H6z" fill="#fff" opacity="0.45" />
  </svg>
);
export const GlyphWallet = (p: P) => (
  <svg {...g(p)}><Floor w={12} />
    <g transform="rotate(-8 15 9)"><rect x="6" y="4" width="18" height="10" rx="0.8" fill="url(#mc-note)" stroke="#4f7a5a" strokeWidth="0.4" /><circle cx="15" cy="9" r="2.6" fill="#eaf4e4" stroke="#4f7a5a" strokeWidth="0.4" /></g>
    <path d="M4.6 10.6h22a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2h-22a2 2 0 0 1-2-2V12.6a2 2 0 0 1 2-2z" fill="#3b1d0b" /><path d="M4 9.6h21.8a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V11.6a2 2 0 0 1 2-2z" fill="url(#gl-hide)" />
    <rect x="3.5" y="11.1" width="22.8" height="14.4" rx="1.2" fill="none" stroke="#f0c98c" strokeWidth="0.6" strokeDasharray="1.3 0.9" /><path d="M2.6 11c6 1.2 19 1.2 24.6 0" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.8" />
    <path d="M20 15.5h9.5v6H20a3 3 0 0 1 0-6z" fill="#5d3013" /><path d="M19.7 15h9.3v5.7h-9.3a2.850 2.850 0 0 1 0-5.7z" fill="url(#gl-hide)" /><circle cx="20.5" cy="17.9" r="1.7" fill="url(#gl-brass)" stroke="#6f4511" strokeWidth="0.3" />
  </svg>
);
export const GlyphKey = (p: P) => (
  <svg {...g(p)}><Floor w={10} />
    <path d="M13.600 14.600 25.500 24.200l-.5 2.600-3.200.2-1.300-1.200.2-1.700-1.900.2-1.500-1.300.2-1.700-1.900.2-4.800-4z" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.5" strokeLinejoin="round" />
    <circle cx="10.800" cy="11" r="6.600" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.5" /><circle cx="9.600" cy="9.800" r="2.300" fill="#5a390c" /><circle cx="9.900" cy="10.200" r="1.800" fill="#2f1c05" opacity="0.55" />
    <path d="M6 9.500a5.200 5.200 0 0 1 5-4" stroke="#fffbe6" strokeWidth="1.200" strokeLinecap="round" opacity="0.9" />
  </svg>
);
export const GlyphCoins = (p: P) => (
  <svg {...g(p)}><Floor w={11} />
    {[23, 18.600, 14.200].map((y, i) => (
      <g key={y} transform={`translate(${i === 1 ? 1.2 : i === 2 ? -0.4 : 0} 0)`}><path d={`M6 ${y}v3c0 2.200 4.500 3.800 10 3.800s10-1.600 10-3.800v-3z`} fill="url(#gl-brass-d)" /><ellipse cx="16" cy={y} rx="10" ry="4" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.4" /></g>
    ))}
    <ellipse cx="15.600" cy="14.200" rx="7" ry="2.600" stroke="#8a5a14" strokeWidth="0.6" opacity="0.7" /><path d="M8.500 12.800c1.600-1.300 4-1.900 6.500-2" stroke="#fffbe6" strokeWidth="1.100" strokeLinecap="round" />
  </svg>
);
export const GlyphDrop = (p: P) => (
  <svg {...g(p)}><Floor w={7} />
    <path d="M16 3.500s8.800 9.100 8.800 15.600A8.800 8.800 0 0 1 16 28a8.800 8.800 0 0 1-8.800-8.900C7.200 12.600 16 3.500 16 3.500Z" fill="url(#gl-water)" /><path d="M11 20.500c.4 2.600 2 4.200 4.400 4.800" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" opacity="0.7" />
    <path d="M15.200 7.500c-2.600 3-5 7-5.300 10" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
  </svg>
);
export const GlyphSpanner = (p: P) => (
  <svg {...g(p)}><Floor w={10} />
    <path d="M27.200 9.200a6.600 6.600 0 0 1-8.700 6.300L9.400 26.300a3.300 3.300 0 0 1-4.900-4.500l10-9.900a6.600 6.600 0 0 1 7.700-8.500l-3.500 4 .8 3.400 3.500.9z" fill="url(#gl-steel)" stroke="#5a6379" strokeWidth="0.6" strokeLinejoin="round" />
    <circle cx="7" cy="24" r="1.300" fill="#3a4155" /><path d="m8 20.500 8.500-8.400" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" opacity="0.9" />
  </svg>
);
export const GlyphAsk = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <path d="M7 4.500h18a4 4 0 0 1 4 4V18a4 4 0 0 1-4 4H15.500L9 27.500V22H7a4 4 0 0 1-4-4V8.500a4 4 0 0 1 4-4Z" fill="url(#gl-enamel)" /><path d="M5 11V8.500a2.500 2.500 0 0 1 2.500-2.500h17A2.500 2.500 0 0 1 27 8.500V11c-7 1.600-15 1.600-22 0Z" fill="url(#gl-gloss)" opacity="0.5" />
    <path d="M16 7.800 17.500 12l4.200 1.400-4.200 1.500L16 19l-1.500-4.100-4.200-1.500 4.200-1.400Z" fill="url(#gl-lamp)" />
  </svg>
);
export const GlyphReceipt = (p: P) => (
  <svg {...g(p)}><Floor w={8} />
    <path d="M8 4h16v23l-2.700-1.900L18.700 27 16 25.100 13.300 27l-2.600-1.900L8 27z" fill="url(#gl-paper)" stroke="#aaa3c4" strokeWidth="0.5" strokeLinejoin="round" />
    <path d="M11 9h7M11 12.500h10" stroke="#8d86a8" strokeWidth="1.400" strokeLinecap="round" /><rect x="11" y="16" width="10" height="4.600" rx="1.200" fill="url(#gl-green)" /><path d="m13.800 18.300 1.400 1.300 3-2.800" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const GlyphBooks = (p: P) => (
  <svg {...g(p)}><Floor w={12} />
    <rect x="5" y="21" width="22" height="6.400" rx="1.300" fill="url(#gl-enamel)" /><path d="M8 22.200h19v4H8z" fill="url(#gl-paper)" /><path d="M5 22.300C5 21.500 5.500 21 6.300 21H9v6.400H6.300c-.8 0-1.300-.5-1.300-1.300z" fill="url(#gl-enamel-d)" />
    <rect x="7" y="14.200" width="20" height="6.200" rx="1.300" fill="url(#gl-brass)" /><path d="M10 15.400h17v3.800H10z" fill="url(#gl-paper)" /><path d="M7 15.500c0-.8.500-1.300 1.300-1.300H11v6.200H8.300c-.8 0-1.300-.5-1.300-1.300z" fill="url(#gl-brass-d)" />
    <g transform="rotate(-7 16 10)"><rect x="5.500" y="7.200" width="20" height="6.200" rx="1.300" fill="url(#gl-green)" /><path d="M8.500 8.400h17v3.800h-17z" fill="url(#gl-paper)" /><path d="M5.500 8.500c0-.8.500-1.300 1.300-1.300h2.700v6.200H6.800c-.8 0-1.300-.5-1.300-1.300z" fill="#0f5b3e" /></g>
  </svg>
);
export const GlyphTelescope = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <path d="m14.500 18-4 9.500M17 18l4.500 9.500M15.800 18v9.500" stroke="url(#gl-steel-d)" strokeWidth="1.700" strokeLinecap="round" />
    <g transform="rotate(-24 16 14)"><rect x="4" y="11.300" width="8" height="6" rx="1" fill="url(#gl-brass-d)" /><rect x="10" y="10" width="11" height="8.600" rx="1.200" fill="url(#gl-enamel)" /><rect x="20" y="8.700" width="8.500" height="11.200" rx="1.400" fill="url(#gl-brass)" /><rect x="27" y="9.400" width="2" height="9.800" rx="1" fill="url(#gl-water)" /><path d="M5 12.400h22" stroke="#fff" strokeWidth="1.100" opacity="0.65" /></g>
    <circle cx="15.800" cy="17.700" r="2" fill="url(#gl-brass)" />
  </svg>
);
export const GlyphReport = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <path d="M9.500 6h15v22h-15z" fill="#b9b2d2" /><path d="M6.500 3.500h12.700L24 8.300V26H6.500z" fill="url(#gl-paper)" stroke="#aaa3c4" strokeWidth="0.500" strokeLinejoin="round" /><path d="M19.200 3.500V8.300H24z" fill="#b3abd0" />
    <rect x="9.600" y="16.500" width="3" height="6" rx="0.700" fill="url(#gl-enamel)" /><rect x="13.900" y="12.500" width="3" height="10" rx="0.700" fill="url(#gl-green)" /><rect x="18.200" y="14.700" width="3" height="7.800" rx="0.700" fill="url(#gl-brass)" /><path d="M9.600 8h6" stroke="#8d86a8" strokeWidth="1.300" strokeLinecap="round" />
  </svg>
);
export const GlyphGear = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <g fill="url(#gl-steel)" stroke="#5a6379" strokeWidth="0.500">{Array.from({ length: 8 }, (_, i) => <rect key={i} x="13.300" y="3.200" width="5.400" height="6" rx="1.200" transform={`rotate(${i * 45} 16 15.500)`} />)}</g>
    <circle cx="16" cy="15.500" r="9" fill="url(#gl-steel)" /><circle cx="16" cy="15.500" r="4.200" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.500" /><circle cx="16" cy="15.500" r="1.700" fill="#4d300a" /><path d="M9.300 13a7.200 7.200 0 0 1 5-4.500" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />
  </svg>
);
