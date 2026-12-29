import type { SVGProps } from "react";
import { PortraitDefs } from "./UnitPortrait";
import OpticsDefs from "./OpticsDefs";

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
        <OpticsDefs />
        {lg("gl-tint", [[0, "#cfe6f7"], [0.4, "#5f86ad"], [1, "#22385a"]])}
        {lg("holo", [[0, "#ff9ed2"], [0.25, "#ffe79a"], [0.5, "#9af0cf"], [0.75, "#9ab8ff"], [1, "#e0a2ff"]], [0, 0, 1, 1])}
        <pattern id="gl-brick" width="3" height="2" patternUnits="userSpaceOnUse"><path d="M0 0h3M0 1h3M0 0v1M1.5 1v1" stroke="#5a4632" strokeWidth="0.18" fill="none" /></pattern>
        <pattern id="gl-brick-l" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 .4h12M0 4.400h12M.4 0v4M6.4 4v4" stroke="#000" strokeOpacity="0.32" strokeWidth="0.8" fill="none" /><path d="M0 1.100h12M0 5.100h12" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.6" /></pattern>
        {lg("gl-stone", [[0, "#f4ede3"], [1, "#c3b4a2"]])}
        <linearGradient id="gl-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <radialGradient id="gl-contact"><stop offset="0" stopColor="#1a1040" stopOpacity="0.38" /><stop offset="1" stopColor="#1a1040" stopOpacity="0" /></radialGradient>
        <radialGradient id="gl-lamp" cx="0.5" cy="0.4"><stop offset="0" stopColor="#fff6cf" /><stop offset="1" stopColor="#ffc04d" /></radialGradient>
      </defs>
    </svg>
  );
}

export const GlyphBuilding = (p: P) => (
  <svg {...g(p)}><Floor w={13} />
    <path d="M2 27.5 14 31 31 26.5 19 24z" fill="#6f9a62" /><path d="M2 27.5 14 31v.8L2 28.300z" fill="#44683d" /><path d="M14 31l17-4.500v.8L14 31.800z" fill="#355530" />
    <path d="M5.5 7.5 14 10v20L5.5 27.500z" fill="url(#gl-stone)" /><path d="M5.5 7.5 14 10v20L5.5 27.500z" fill="url(#gl-brick)" opacity="0.55" /><path d="M14 10 26 6.800v20L14 30z" fill="#9c8a76" /><path d="M14 10 26 6.800v20L14 30z" fill="url(#gl-brick)" opacity="0.4" />
    {[12.5, 17.3, 22.1].map((y, r) => <g key={y}>{[0, 1].map((c) => <path key={c} d={`M${6.8 + c * 3.6} ${y - 1.6 + c * 1.06}l2.6.77v3l-2.6-.77z`} fill={r === 1 && c === 0 ? "#33507c" : "url(#gl-lamp)"} stroke="#5a4632" strokeWidth="0.25" />)}{[0, 1, 2].map((c) => <g key={c}><path d={`M${15.3 + c * 3.6} ${y + 0.3 - c * 0.96}l2.7-.72v3l-2.7.72z`} fill={(r + c) % 3 === 0 ? "url(#gl-lamp)" : "url(#gl-tint)"} stroke="#4b3a29" strokeWidth="0.25" /><path d={`M${15.5 + c * 3.6} ${y + 2.7 - c * 0.96}l1.7-2.9`} stroke="#fff" strokeOpacity="0.7" strokeWidth="0.45" /></g>)}</g>)}
    <path d="M4.8 7.3 17 3.800l9.8 2.800L14 10.200z" fill="url(#gl-enamel)" /><path d="M4.8 7.3 14 10.200l12.8-3.6" stroke="#cbb6ff" strokeWidth="0.5" /><path d="M16 6.600V4q1.9-.9 3.8 0v2.600q-1.9.9-3.8 0z" fill="#22222b" /><path d="M16.7 4.400v2.3" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.5" />
    <circle cx="28" cy="22.5" r="3" fill="#2f6b43" /><circle cx="27" cy="21.3" r="1.7" fill="#63ad78" /><path d="M28 24.500v2.5" stroke="#5a3d22" strokeWidth="0.9" /><circle cx="4.3" cy="26.6" r="1.7" fill="#2f6b43" /><circle cx="3.8" cy="26" r="0.9" fill="#63ad78" /></svg>
);
export const GlyphWallet = (p: P) => (
  <svg {...g(p)}><Floor w={12} />
    <g transform="rotate(-8 15 9)"><rect x="6" y="4" width="18" height="10" rx="0.8" fill="url(#mc-note)" stroke="#4f7a5a" strokeWidth="0.4" /><circle cx="15" cy="9" r="2.6" fill="#eaf4e4" stroke="#4f7a5a" strokeWidth="0.4" /></g>
    <path d="M4.6 10.6h22a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2h-22a2 2 0 0 1-2-2V12.6a2 2 0 0 1 2-2z" fill="#3b1d0b" /><path d="M4 9.6h21.8a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V11.6a2 2 0 0 1 2-2z" fill="url(#gl-hide)" />
    <rect x="3.5" y="11.1" width="22.8" height="14.4" rx="1.2" fill="none" stroke="#f0c98c" strokeWidth="0.6" strokeDasharray="1.3 0.9" /><path d="M2.6 11c6 1.2 19 1.2 24.6 0" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.8" />
    <path d="M20 15.5h9.5v6H20a3 3 0 0 1 0-6z" fill="#5d3013" /><path d="M19.7 15h9.3v5.7h-9.3a2.85 2.85 0 0 1 0-5.7z" fill="url(#gl-hide)" /><circle cx="20.5" cy="17.9" r="1.7" fill="url(#gl-brass)" stroke="#6f4511" strokeWidth="0.3" />
  </svg>
);
export const GlyphKey = (p: P) => (
  <svg {...g(p)}><Floor w={11} />
    <path d="M3.5 14.500c0-3 2-5.5 4.8-5.500h1.500v14.500c0 1.2-.8 2-2 2H5.500c-1.2 0-2-.8-2-2z" fill="#3b1d0b" transform="translate(1 1.2)" /><path d="M3.5 14.500c0-3 2-5.5 4.8-5.500h1.500v14.500c0 1.2-.8 2-2 2H5.500c-1.2 0-2-.8-2-2z" fill="url(#gl-hide)" /><path d="M4.6 14.800c0-2.5 1.6-4.6 3.9-4.700v13.300c0 .6-.4 1-1 1H5.600c-.6 0-1-.4-1-1z" stroke="#f0c98c" strokeWidth="0.5" strokeDasharray="1.1 0.8" />
    <ellipse cx="10.3" cy="9.3" rx="3.3" ry="3" stroke="#4a5168" strokeWidth="1.7" /><ellipse cx="10.3" cy="9.3" rx="3.3" ry="3" stroke="url(#gl-steel)" strokeWidth="1.1" />
    <g transform="translate(1.2 1.3)" fill="#2a1a05" opacity="0.4"><circle cx="16" cy="9.5" r="5.2" /><path d="m18 13 9.5 10.5-2 2.5-10.5-11z" /></g>
    <path d="M18.6 12.5 28.5 23.300l-.3 2.7-2.7.4-1.2-1.3.1-1.7-1.7.3-1.3-1.4.1-1.7-1.7.2-4-4.300z" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.45" strokeLinejoin="round" /><path d="m18.5 14.3 8.8 9.7" stroke="#fff3c9" strokeWidth="0.7" />
    <circle cx="15.3" cy="8.7" r="5.4" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.45" /><circle cx="15.3" cy="8.7" r="3.9" stroke="#8a5a14" strokeWidth="0.4" /><circle cx="13.3" cy="8.3" r="1.7" fill="#3a2405" /><path d="M11.2 7a4.5 4.5 0 0 1 4-2.8" stroke="#fffdf0" strokeWidth="1" strokeLinecap="round" /></svg>
);
export const GlyphCoins = (p: P) => (
  <svg {...g(p)}><Floor w={11} />
    {[24, 20.6, 17.2].map((y, i) => (
      <g key={y} transform={`translate(${[0, 1.1, -0.5][i]} 0)`}><path d={`M6 ${y}v2.600c0 2.2 4.5 3.7 10 3.700s10-1.5 10-3.700V${y}z`} fill="url(#gl-brass-d)" />{Array.from({ length: 15 }, (_, k) => { const a = (k + 0.5) * Math.PI / 15; return <path key={k} d={`M${(16 + Math.cos(a) * 10).toFixed(2)} ${(y + Math.sin(a) * 3.7).toFixed(2)}v2.5`} stroke={k > 8 ? "#ffe9ae" : "#4d300a"} strokeOpacity="0.55" strokeWidth="0.5" />; })}<ellipse cx="16" cy={y} rx="10" ry="3.7" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.35" /></g>
    ))}
    <ellipse cx="15.5" cy="17.2" rx="7.6" ry="2.6" stroke="#8a5a14" strokeWidth="0.5" /><path d="M13 18.200v-1.900l2.6-.8v2.700M15.6 16l2 .5v1.700M12.3 18.200h6" stroke="#7a5210" strokeWidth="0.5" /><path d="M7.5 15.900c1.7-1.3 4.3-2 7-2.1" stroke="#fffdf0" strokeWidth="1" strokeLinecap="round" />
    <g transform="rotate(14 23 9)"><ellipse cx="24" cy="10" rx="6.4" ry="6.4" fill="#4d300a" /><circle cx="23" cy="9" r="6.4" fill="url(#gl-steel)" stroke="#4a5168" strokeWidth="0.7" strokeDasharray="0.6 0.5" /><circle cx="23" cy="9" r="4.7" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.4" /><path d="M21.5 11.700V7l3-.9v5.6" stroke="#6f4511" strokeWidth="0.8" /></g></svg>
);
export const GlyphDrop = (p: P) => (
  <svg {...g(p)}><Floor w={7} />
    <path d="M16 3.500s8.8 9.1 8.8 15.600A8.8 8.8 0 0 1 16 28a8.8 8.8 0 0 1-8.8-8.900C7.2 12.6 16 3.5 16 3.500Z" fill="url(#gl-water)" /><path d="M11 20.500c.4 2.6 2 4.2 4.4 4.8" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
    <path d="M15.2 7.500c-2.6 3-5 7-5.3 10" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
  </svg>
);
export const GlyphSpanner = (p: P) => (
  <svg {...g(p)}><Floor w={10} />
    <path d="M27.2 9.200a6.6 6.6 0 0 1-8.7 6.300L9.4 26.300a3.3 3.3 0 0 1-4.9-4.500l10-9.900a6.6 6.6 0 0 1 7.7-8.500l-3.5 4 .8 3.4 3.5.9z" fill="url(#gl-steel)" stroke="#5a6379" strokeWidth="0.6" strokeLinejoin="round" />
    <circle cx="7" cy="24" r="1.3" fill="#3a4155" /><path d="m8 20.5 8.5-8.4" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity="0.9" />
  </svg>
);
export const GlyphAsk = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <path d="M7 4.500h18a4 4 0 0 1 4 4V18a4 4 0 0 1-4 4H15.500L9 27.500V22H7a4 4 0 0 1-4-4V8.500a4 4 0 0 1 4-4Z" fill="url(#gl-enamel)" /><path d="M5 11V8.500a2.5 2.5 0 0 1 2.5-2.500h17A2.5 2.5 0 0 1 27 8.500V11c-7 1.6-15 1.6-22 0Z" fill="url(#gl-gloss)" opacity="0.5" />
    <path d="M16 7.8 17.5 12l4.2 1.4-4.2 1.500L16 19l-1.5-4.1-4.2-1.5 4.2-1.400Z" fill="url(#gl-lamp)" />
  </svg>
);
export const GlyphReceipt = (p: P) => (
  <svg {...g(p)}><Floor w={8} />
    <path d="M8 4h16v23l-2.7-1.900L18.7 27 16 25.1 13.3 27l-2.6-1.900L8 27z" fill="url(#gl-paper)" stroke="#aaa3c4" strokeWidth="0.5" strokeLinejoin="round" />
    <path d="M11 9h7M11 12.500h10" stroke="#8d86a8" strokeWidth="1.4" strokeLinecap="round" /><rect x="11" y="16" width="10" height="4.6" rx="1.2" fill="url(#gl-green)" /><path d="m13.8 18.3 1.4 1.3 3-2.8" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const GlyphBooks = (p: P) => (
  <svg {...g(p)}><Floor w={12} />
    <rect x="5" y="21" width="22" height="6.4" rx="1.3" fill="url(#gl-enamel)" /><path d="M8 22.200h19v4H8z" fill="url(#gl-paper)" /><path d="M5 22.300C5 21.5 5.5 21 6.3 21H9v6.400H6.300c-.8 0-1.3-.5-1.3-1.300z" fill="url(#gl-enamel-d)" />
    <rect x="7" y="14.2" width="20" height="6.2" rx="1.3" fill="url(#gl-brass)" /><path d="M10 15.400h17v3.800H10z" fill="url(#gl-paper)" /><path d="M7 15.500c0-.8.5-1.3 1.3-1.300H11v6.200H8.300c-.8 0-1.3-.5-1.3-1.300z" fill="url(#gl-brass-d)" />
    <g transform="rotate(-7 16 10)"><rect x="5.5" y="7.2" width="20" height="6.2" rx="1.3" fill="url(#gl-green)" /><path d="M8.5 8.400h17v3.800h-17z" fill="url(#gl-paper)" /><path d="M5.5 8.500c0-.8.5-1.3 1.3-1.300h2.700v6.200H6.800c-.8 0-1.3-.5-1.3-1.300z" fill="#0f5b3e" /></g>
  </svg>
);
export const GlyphTelescope = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <path d="m14.5 18-4 9.500M17 18l4.5 9.500M15.8 18v9.5" stroke="url(#gl-steel-d)" strokeWidth="1.7" strokeLinecap="round" />
    <g transform="rotate(-24 16 14)"><rect x="4" y="11.3" width="8" height="6" rx="1" fill="url(#gl-brass-d)" /><rect x="10" y="10" width="11" height="8.6" rx="1.2" fill="url(#gl-enamel)" /><rect x="20" y="8.7" width="8.5" height="11.2" rx="1.4" fill="url(#gl-brass)" /><rect x="27" y="9.4" width="2" height="9.8" rx="1" fill="url(#gl-water)" /><path d="M5 12.400h22" stroke="#fff" strokeWidth="1.1" opacity="0.65" /></g>
    <circle cx="15.8" cy="17.7" r="2" fill="url(#gl-brass)" />
  </svg>
);
export const GlyphReport = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <path d="M9.5 6h15v22h-15z" fill="#b9b2d2" /><path d="M6.5 3.500h12.700L24 8.300V26H6.500z" fill="url(#gl-paper)" stroke="#aaa3c4" strokeWidth="0.5" strokeLinejoin="round" /><path d="M19.2 3.500V8.300H24z" fill="#b3abd0" />
    <rect x="9.6" y="16.5" width="3" height="6" rx="0.7" fill="url(#gl-enamel)" /><rect x="13.9" y="12.5" width="3" height="10" rx="0.7" fill="url(#gl-green)" /><rect x="18.2" y="14.7" width="3" height="7.8" rx="0.7" fill="url(#gl-brass)" /><path d="M9.6 8h6" stroke="#8d86a8" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);
export const GlyphGear = (p: P) => (
  <svg {...g(p)}><Floor w={9} />
    <g fill="url(#gl-steel)" stroke="#5a6379" strokeWidth="0.5">{Array.from({ length: 8 }, (_, i) => <rect key={i} x="13.3" y="3.2" width="5.4" height="6" rx="1.2" transform={`rotate(${i * 45} 16 15.5)`} />)}</g>
    <circle cx="16" cy="15.5" r="9" fill="url(#gl-steel)" /><circle cx="16" cy="15.5" r="4.2" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.5" /><circle cx="16" cy="15.5" r="1.7" fill="#4d300a" /><path d="M9.3 13a7.2 7.2 0 0 1 5-4.5" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);
