import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

const base = (p: P): P => ({
  width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, ...p,
});

/**
 * The marks that must read at a glance (tick, plus, arrows). Each is a raised
 * bar: a shade below, the body in the text colour, and a lit upper edge.
 */
function Mark({ p, children }: { p: P; children: React.ReactNode }) {
  return (
    <svg {...base(p)} strokeWidth={2.7} className={`mark ${p.className ?? ""}`}>
      <g transform="translate(0.9 1.2)" stroke="#120828" strokeOpacity="0.38">{children}</g>
      <g>{children}</g>
      <g transform="translate(-0.4 -0.5)" stroke="#fff" strokeOpacity="0.6" strokeWidth={0.8}>{children}</g>
    </svg>
  );
}

/** Small lit objects. Their paints live in GlyphDefs, which the root layout puts on every page. */
const solid = (p: P): P => ({ width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true, ...p, className: `obj ${p.className ?? ""}` });
const Cast = ({ cx = 13.4, w = 7.5 }: { cx?: number; w?: number }) => <ellipse cx={cx} cy="22" rx={w} ry="1.5" fill="url(#gl-contact)" />;

export const IconBuilding = (p: P) => (
  <svg {...solid(p)}><Cast w={9} /><path d="M15 8.5 21 10.500V21.500H15z" fill="#8f7f6c" /><path d="M16.5 12l3 .8v1.900l-3-.6zM16.5 16l3 .5v1.900l-3-.4z" fill="#4a3d78" /><path d="M3.5 4.5 15 2.800V21.500H3.500z" fill="url(#gl-stone)" /><path d="M2.6 4.7 15.8 2.700v1.900L2.6 6.500z" fill="url(#gl-brass)" />{[8, 12.2, 16.4].map((y, r) => [5.2, 8.4, 11.6].map((x, c) => <rect key={`${x}${y}`} x={x} y={y - c * 0.3} width="2.1" height="2.6" rx="0.3" fill={(r + c) % 3 === 1 ? "#4a3d78" : "url(#gl-lamp)"} />))}<path d="M4 5.500V21.5" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.7" /></svg>
);
export const IconCoins = (p: P) => (
  <svg {...solid(p)}><Cast w={9} /><rect x="2" y="4.5" width="19" height="11" rx="1.2" fill="url(#mc-note)" stroke="#4f7a5a" strokeWidth="0.5" transform="rotate(-6 11 10)" /><circle cx="10.5" cy="10.2" r="3" fill="#eaf4e4" stroke="#4f7a5a" strokeWidth="0.5" />{[19.5, 17.4, 15.3].map((y) => <g key={y}><path d={`M9.5 ${y}v1.300c0 1 2.5 1.8 5.6 1.800s5.6-.8 5.6-1.800V${y}z`} fill="url(#gl-brass-d)" /><ellipse cx="15.1" cy={y} rx="5.6" ry="1.9" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.3" /></g>)}</svg>
);
export const IconChart = (p: P) => (
  <svg {...base(p)}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></svg>
);
export const IconGear = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
);
export const IconPhone = (p: P) => (
  <svg {...solid(p)}><Cast cx={13} w={5.5} /><rect x="6.8" y="2" width="11.2" height="20" rx="2.5" fill="#0e0c16" /><rect x="6" y="1.5" width="11.2" height="20" rx="2.5" fill="url(#gl-steel-d)" stroke="#20243a" strokeWidth="0.4" /><rect x="7" y="3.6" width="9.2" height="14.8" rx="0.7" fill="url(#gl-green)" /><path d="M7 3.600h6.500L7 14z" fill="#fff" opacity="0.38" /><path d="m9.2 11.3 1.7 1.7 3.2-3.6" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /><circle cx="11.6" cy="19.9" r="0.9" fill="#d7dbe6" /></svg>
);
export const IconReceipt = (p: P) => (
  <svg {...solid(p)}><Cast cx={13} w={6.5} /><path d="M6 2.500h12.500v19l-2.1-1.5-2.1 1.5-2.1-1.5-2.1 1.500L8 20l-2 1.500z" fill="url(#gl-paper)" stroke="#8f87ab" strokeWidth="0.5" strokeLinejoin="round" /><path d="M8.5 6.500h5M8.5 9.300h7.5" stroke="#7a7396" strokeWidth="1.1" strokeLinecap="round" /><rect x="8.5" y="12" width="7.5" height="3.6" rx="0.8" fill="url(#gl-green)" /></svg>
);
export const IconChat = (p: P) => (
  <svg {...solid(p)}><Cast w={7} /><path d="M12.6 3.300c5.3 0 9.4 3.6 9.4 8.100s-4.1 8.1-9.4 8.100c-1.3 0-2.5-.2-3.6-.6L4.6 21l1.2-4.200c-1.6-1.4-2.5-3.3-2.5-5.4 0-4.5 4-8.1 9.3-8.100z" fill="#0b4a30" /><path d="M12 2.500c5.3 0 9.4 3.6 9.4 8.100s-4.1 8.1-9.4 8.100c-1.3 0-2.5-.2-3.6-.6L4 20.2 5.2 16c-1.6-1.4-2.5-3.3-2.5-5.400C2.7 6.1 6.7 2.5 12 2.500z" fill="url(#gl-green)" /><path d="M12 3.500c4.3 0 7.7 2.4 8.3 5.5-3.7 1.9-12.6 2.3-16.7.8C4.1 6.2 7.5 3.5 12 3.500z" fill="#fff" opacity="0.36" />{[8, 12, 16].map((x) => <circle key={x} cx={x} cy="11" r="1.3" fill="#fff" />)}</svg>
);
export const IconPlus = (p: P) => (
  <Mark p={p}><path d="M12 5v14M5 12h14" /></Mark>
);
export const IconUndo = (p: P) => (
  <Mark p={p}><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></Mark>
);
export const IconCheck = (p: P) => (
  <Mark p={p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Mark>
);
export const IconX = (p: P) => (
  <Mark p={p}><path d="M6 6l12 12M18 6 6 18" /></Mark>
);
export const IconDownload = (p: P) => (
  <svg {...solid(p)}><Cast w={8.5} /><path d="M3 14h18.500v6.200c0 .8-.6 1.3-1.3 1.300H4.300c-.8 0-1.3-.6-1.3-1.300z" fill="url(#gl-steel-d)" /><path d="M3 14h4.500l1.5 2.500h6.500l1.5-2.500h4.500v1.200H3z" fill="url(#gl-steel)" /><path d="M10 2.500h4.500v6.300h3.300l-5.5 5.9-5.6-5.900H10z" fill="url(#gl-green)" stroke="#0b4a30" strokeWidth="0.4" strokeLinejoin="round" /><path d="M10.7 3.200v6.3" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" /></svg>
);
export const IconUpload = (p: P) => (
  <svg {...solid(p)}><Cast w={8.5} /><path d="M3 14h18.500v6.200c0 .8-.6 1.3-1.3 1.300H4.300c-.8 0-1.3-.6-1.3-1.300z" fill="url(#gl-steel-d)" /><path d="M3 14h4.500l1.5 2.500h6.500l1.5-2.500h4.500v1.200H3z" fill="url(#gl-steel)" /><path d="M10 14.500V8.200H6.700l5.6-5.9 5.5 5.900h-3.300v6.300z" fill="url(#gl-enamel)" stroke="#2a1863" strokeWidth="0.4" strokeLinejoin="round" /><path d="M10.7 13.800V7.5" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" /></svg>
);
export const IconChevron = (p: P & { dir?: "left" | "right" }) => {
  const { dir = "right", ...rest } = p;
  return <Mark p={rest}><path d={dir === "right" ? "m9 5 7 7-7 7" : "m15 5-7 7 7 7"} /></Mark>;
};
export const IconAlert = (p: P) => (
  <svg {...solid(p)}><Cast w={8.5} /><path d="M12.6 3.300c.7-1.2 1.5-1.2 2.2 0l7.2 15c.6 1.2 0 2.2-1.3 2.200H5c-1.3 0-1.9-1-1.3-2.200z" fill="#7a1a20" /><path d="M10.9 2.700c.7-1.2 1.5-1.2 2.2 0l7.9 15c.6 1.2 0 2.2-1.3 2.200H4.300c-1.3 0-1.9-1-1.3-2.200z" fill="url(#mc-red)" /><path d="M12 4.6 5 18h14z" fill="#fff6e0" /><path d="M12 9v4.5" stroke="#7a1a20" strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="16.2" r="1.2" fill="#7a1a20" /></svg>
);
export const IconInfo = (p: P) => (
  <svg {...solid(p)}><Cast cx={13} w={7} /><circle cx="12.7" cy="12.5" r="9.3" fill="#1b0f49" /><circle cx="12" cy="11.7" r="9.3" fill="url(#gl-steel)" /><circle cx="12" cy="11.7" r="7.7" fill="url(#gl-enamel)" /><path d="M5.2 9a7.2 7.2 0 0 1 13.2-.6C14.5 10.3 9 10.7 5.2 9z" fill="#fff" opacity="0.34" /><path d="M12 11v4.7" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" /><circle cx="12" cy="7.7" r="1.3" fill="#fff" /></svg>
);
export const IconCloud = (p: P) => (
  <svg {...base(p)}><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4 4 0 0 1 0 8.5Z" /></svg>
);
export const IconLayers = (p: P) => (
  <svg {...base(p)}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /><path d="m3 17.5 9 5 9-5" /></svg>
);
export const IconGrid = (p: P) => (
  <svg {...base(p)}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>
);
export const IconArrowRight = (p: P) => (
  <Mark p={p}><path d="M5 12h14M13 6l6 6-6 6" /></Mark>
);
export const IconMail = (p: P) => (
  <svg {...solid(p)}><Cast w={8.5} /><rect x="2.6" y="5.6" width="19.4" height="14.4" rx="1.5" fill="#9a90b8" /><rect x="2" y="5" width="19.4" height="14.4" rx="1.5" fill="url(#gl-paper)" /><path d="m2.5 18.7 7-7.200M21 18.700l-7-7.2" stroke="#a79fc4" strokeWidth="0.7" /><path d="M2.3 5.8 11.7 13.5 21.1 5.800C21 5.3 20.5 5 20 5H3.400c-.5 0-1 .3-1.1.8z" fill="#fff" stroke="#a79fc4" strokeWidth="0.5" /><circle cx="11.7" cy="12.8" r="2.3" fill="url(#mc-red)" /></svg>
);
export const IconLock = (p: P) => (
  <svg {...solid(p)}><Cast w={7} /><path d="M7.5 11V7.700a4.5 4.5 0 0 1 9 0V11" stroke="#4a5168" strokeWidth="3" /><path d="M7.5 11V7.700a4.5 4.5 0 0 1 9 0V11" stroke="url(#gl-steel)" strokeWidth="2.1" /><rect x="5" y="10.6" width="15" height="11" rx="1.8" fill="#6f4511" /><rect x="4.4" y="10" width="15" height="11" rx="1.8" fill="url(#gl-brass)" /><path d="M5.2 10.900h13" stroke="#fffbe6" strokeWidth="0.8" /><circle cx="11.9" cy="14.6" r="1.6" fill="#3a2405" /><path d="M11.2 15h1.400l.5 3.200h-2.400z" fill="#3a2405" /></svg>
);
export const IconEye = (p: P) => (
  <svg {...solid(p)}><Cast cx={13} w={7} /><path d="M1.8 12S5.8 4.8 12 4.8 22.2 12 22.2 12 18.2 19.2 12 19.2 1.8 12 1.8 12Z" fill="url(#gl-paper)" stroke="#5d5474" strokeWidth="1" /><circle cx="12" cy="12" r="5.2" fill="url(#gl-water)" stroke="#1c3f70" strokeWidth="0.5" /><circle cx="12" cy="12" r="2.5" fill="#0c0a18" /><circle cx="10.4" cy="10.2" r="1.3" fill="#fff" /><path d="M3 11.500C5 8 8 5.8 12 5.800s7 2.2 9 5.7" stroke="#2a1a4a" strokeOpacity="0.3" strokeWidth="1.5" /></svg>
);
export const IconEyeOff = (p: P) => (
  <svg {...solid(p)}><Cast cx={13} w={7} /><path d="M1.8 12S5.8 4.8 12 4.8 22.2 12 22.2 12 18.2 19.2 12 19.2 1.8 12 1.8 12Z" fill="url(#gl-paper)" stroke="#5d5474" strokeWidth="1" /><circle cx="12" cy="12" r="5.2" fill="url(#gl-water)" stroke="#1c3f70" strokeWidth="0.5" /><circle cx="12" cy="12" r="2.5" fill="#0c0a18" /><circle cx="10.4" cy="10.2" r="1.3" fill="#fff" /><path d="M3 11.500C5 8 8 5.8 12 5.800s7 2.2 9 5.7" stroke="#2a1a4a" strokeOpacity="0.3" strokeWidth="1.5" /><path d="M4.2 4.9 20.7 21" stroke="#1a1040" strokeOpacity="0.35" strokeWidth="3.2" strokeLinecap="round" /><path d="M3.5 3.5 20 19.9" stroke="#4a5168" strokeWidth="3" strokeLinecap="round" /><path d="M3.5 3.5 20 19.9" stroke="url(#gl-steel)" strokeWidth="2" strokeLinecap="round" /></svg>
);
export const IconShield = (p: P) => (
  <svg {...solid(p)}><Cast w={7} /><path d="M12.6 3 20.5 6v5.500c0 4.8-3.2 8.7-7.9 10-4.7-1.3-7.9-5.2-7.9-10V6z" fill="#6f4511" /><path d="M12 2.3 19.9 5.300v5.500c0 4.8-3.2 8.7-7.9 10-4.7-1.3-7.9-5.2-7.9-10V5.300z" fill="url(#gl-brass)" /><path d="M12 4.2 18 6.500v4.500c0 3.7-2.4 6.6-6 7.8-3.6-1.2-6-4.1-6-7.800V6.500z" fill="url(#gl-green)" /><path d="M12 4.200v14.600c-3.6-1.2-6-4.1-6-7.800V6.500z" fill="#fff" opacity="0.2" /><path d="m9 11 2.3 2.300L15.5 9" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export const IconUsers = (p: P) => (
  <svg {...base(p)}><circle cx="9" cy="8" r="3.2" /><path d="M2.8 20c.4-3.4 3-5.4 6.2-5.4s5.8 2 6.2 5.4" /><path d="M16.5 4.9a3.2 3.2 0 0 1 0 6.2M18 14.8c1.9.6 3.1 2.3 3.4 5.2" /></svg>
);
export const IconPlay = (p: P) => (
  <svg {...solid(p)}><path d="M8.2 5.200v15.600L21 13z" fill="#120828" opacity="0.4" /><path d="M7 3.800a1 1 0 0 1 1.5-.9l12.2 8.200a1 1 0 0 1 0 1.700L8.5 21a1 1 0 0 1-1.5-.9z" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.5" /><path d="M8.3 4.6 19 11.8 8.3 13.500z" fill="#fff" opacity="0.45" /></svg>
);
export const IconPause = (p: P) => (
  <svg {...solid(p)}>{[5.2, 13.8].map((x) => <g key={x}><rect x={x + 1.2} y="4.5" width="5" height="17" rx="1.4" fill="#120828" opacity="0.4" /><rect x={x} y="3" width="5" height="17" rx="1.4" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.5" /><path d={`M${x + 1.3} 4.500v14`} stroke="#fff" strokeOpacity="0.65" /></g>)}</svg>
);
export const IconShare = (p: P) => (
  <svg {...solid(p)}><Cast w={8} /><path d="M4 11h16.500v9.500a1.5 1.5 0 0 1-1.5 1.500H5.500A1.5 1.5 0 0 1 4 20.500z" fill="url(#gl-hide)" /><path d="M4 11h16.500v2H4z" fill="#fff" opacity="0.25" /><rect x="5.4" y="12.6" width="13.7" height="7.9" rx="0.8" stroke="#f0c98c" strokeWidth="0.5" strokeDasharray="1.1 0.8" /><path d="M10.2 14V7.500H7l5.3-5.7 5.3 5.700h-3.200V14z" fill="url(#gl-steel)" stroke="#4a5168" strokeWidth="0.5" strokeLinejoin="round" /></svg>
);
export const IconSearch = (p: P) => (
  <svg {...solid(p)}><path d="m15.6 15.8 5.6 5.7" stroke="#1a1040" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" /><path d="m14.8 14.8 5.7 5.7" stroke="url(#gl-brass-d)" strokeWidth="3.5" strokeLinecap="round" /><circle cx="9.9" cy="9.7" r="7" fill="#d9ecf8" fillOpacity="0.7" stroke="#4a5168" strokeWidth="2.6" /><circle cx="9.9" cy="9.7" r="7" stroke="url(#gl-steel)" strokeWidth="1.9" /><path d="M5.8 8.700a4.4 4.4 0 0 1 3.3-3.2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>
);
export const IconActivity = (p: P) => (
  <svg {...base(p)}><path d="M3 12h4l2.5-6 5 12 2.5-6H21" /></svg>
);
export const IconClock = (p: P) => (
  <svg {...solid(p)}><Cast cx={13} w={7} /><circle cx="12.7" cy="12.5" r="9.3" fill="#5a390c" /><circle cx="12" cy="11.7" r="9.3" fill="url(#gl-brass)" /><circle cx="12" cy="11.7" r="7.3" fill="#fdfaf1" stroke="#8a5a14" strokeWidth="0.4" /><path d="M12 5.700v1.100M12 16.600v1.100M6 11.700h1.100M16.9 11.700H18" stroke="#4d300a" strokeWidth="0.9" /><path d="M12 7.700v4l2.7 1.8" stroke="#231605" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="11.7" r="1" fill="#a32a2a" /></svg>
);
export const IconSparkle = (p: P) => (
  <svg {...solid(p)}><path d="M12.9 3.7 15 10.700l7 2.2-7 2.2-2.1 7-2.1-7-7-2.2 7-2.200z" fill="#120828" opacity="0.35" /><path d="M12 2.5 14.1 9.7 21.5 12l-7.4 2.300L12 21.500l-2.1-7.200L2.5 12l7.4-2.300z" fill="url(#gl-brass)" stroke="#8a5a14" strokeWidth="0.4" strokeLinejoin="round" /><path d="M12 2.500V12L9.9 9.700zM2.5 12H12l-2.1 2.300z" fill="#fff8dc" opacity="0.85" /><path d="M21.5 12H12l2.1-2.300zM12 21.500V12l2.1 2.300z" fill="#7a4e10" opacity="0.4" /></svg>
);

export const IconMore = (p: P) => (
  <Mark p={p}><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></Mark>
);
export const IconTelescope = (p: P) => (
  <svg {...base(p)}><path d="M3 17.5 9 11l4 4 8-9" /><path d="M15 6h6v6" /><path d="M3 21h18" strokeDasharray="2 3" /></svg>
);
export const IconFilter = (p: P) => (
  <svg {...solid(p)}>{[[5, 15.5], [12, 8], [19, 13]].map(([y, x]) => <g key={y}><rect x="2" y={y - 1.5} width="20" height="3" rx="1.5" fill="#4a4360" /><path d={`M3.2 ${y - 0.9}h17.6`} stroke="#120828" strokeOpacity="0.7" strokeWidth="0.8" /><circle cx={x + 0.6} cy={y + 0.9} r="3" fill="#120828" opacity="0.4" /><circle cx={x} cy={y} r="2.9" fill="url(#gl-steel)" stroke="#4a5168" strokeWidth="0.5" /><circle cx={x - 0.7} cy={y - 0.8} r="0.9" fill="#fff" /></g>)}</svg>
);
export const IconPen = (p: P) => (
  <svg {...solid(p)}><path d="M5 21.5 19.5 7" stroke="#1a1040" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" /><path d="M8 13.5 17 4.300a2.6 2.6 0 0 1 3.7 3.700l-9.2 9z" fill="url(#gl-enamel)" /><path d="m8 13.5 3.5 3.5-1.5 1.500L6.5 15z" fill="url(#gl-brass)" /><path d="M6.5 15 10 18.5 3.5 21z" fill="url(#gl-steel)" stroke="#4a5168" strokeWidth="0.3" /><path d="m3.5 21 3-2.8" stroke="#20243a" strokeWidth="0.7" /><path d="m9.5 13.5 8.5-8.6" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" /></svg>
);
export const IconDrop = (p: P) => (
  <svg {...base(p)}><path d="M12 3s6.5 6.6 6.5 11.2A6.5 6.5 0 0 1 12 21a6.5 6.5 0 0 1-6.5-6.8C5.5 9.6 12 3 12 3Z" /></svg>
);
export const IconWrench = (p: P) => (
  <svg {...base(p)}><path d="M14.5 6.500a4 4 0 0 1 5-3.800l-2.6 2.6 1.8 1.8 2.6-2.600a4 4 0 0 1-5.3 4.900L7.5 18a2.1 2.1 0 0 1-3-3L13 6.5" /></svg>
);
