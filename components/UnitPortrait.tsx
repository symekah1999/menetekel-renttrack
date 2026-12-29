import { FLOORS } from "@/lib/config";
import type { UnitStatus } from "@/lib/status";

/**
 * A close-up of one home's window. Lived in: warm light, curtains, somebody's
 * lamp or plant. Vacant: a bare, cool room. The strip on the balcony edge
 * carries the status colour; the words beside it always say the same thing.
 * Which curtains and which plant is fixed by the unit, so a home keeps its look.
 */
const CLOTH = [["#e9d8c0", "#b99468"], ["#cdbdf0", "#7d62bd"], ["#c4dfd3", "#5c967c"], ["#f0c9b4", "#bf7352"], ["#dfe3ec", "#8e98b0"]];

export default function UnitPortrait({ floor, unit, status, size = 56 }: { floor: number; unit: string; status: UnitStatus; size?: number }) {
  const seed = floor * 7 + [...unit].reduce((s, c) => s + c.charCodeAt(0), 0);
  const wide = unit.includes("+"), lived = status !== "vacant";
  const x = wide ? 7 : 13, w = wide ? 50 : 38, y = floor === FLOORS.length - 1 ? 21 : 14, h = 47 - y, r = x + w;
  const [cloth, fold] = CLOTH[seed % CLOTH.length];
  const cw = wide ? 9 : 7.5, item = seed % 3;
  return (
    <svg className="portrait" data-status={status} width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable="false">
      <rect width="64" height="64" fill="url(#up-wall)" /><rect y="12" width="64" height="42" fill="url(#up-brick)" />
      {floor === FLOORS.length - 1 ? (
        <>
          <rect width="64" height="13" fill="url(#up-sky)" />
          <path d="M41 11V4.500q5-2 10 0V11z" fill="#23232c" /><path d="M41 6.500h10M41 8.700h10" stroke="#4a4a58" strokeWidth="0.700" /><path d="M43 5v6" stroke="#fff" strokeOpacity="0.25" />
          <rect y="10.500" width="64" height="4" fill="url(#gl-enamel)" /><path d="M0 10.800h64" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.600" />
          <rect y="14.500" width="64" height="5" fill="url(#up-shade)" />
        </>
      ) : (
        <><rect width="64" height="5" fill="#dccfbd" /><path d="M0 5h64" stroke="#8b7a66" strokeWidth="0.500" /><rect y="5" width="64" height="7" fill="url(#up-shade)" /></>
      )}
      {/* the frame stands proud of the wall, so it throws a shadow down and to the right */}
      <rect x={x + 1.4} y={y + 1.8} width={w} height={h} rx="1" fill="#3a2a1a" opacity="0.28" />
      <rect x={x} y={y} width={w} height={h} rx="1" fill="#f8f4ec" /><path d={`M${x} ${y + 0.3}h${w}`} stroke="#fff" strokeWidth="0.700" />
      <svg x={x + 1.8} y={y + 1.8} width={w - 3.6} height={h - 3.6} viewBox={`${x + 1.8} ${y + 1.8} ${w - 3.6} ${h - 3.6}`}>
        <rect x={x} y={y} width={w} height={h} fill={lived ? "url(#up-warm)" : "url(#up-cool)"} />
        {lived ? (
          <>
            <path d={`M${x} 41h${w}v6H${x}z`} fill="#8a4f1f" opacity="0.55" />
            <circle cx={x + w * 0.55} cy={y + 9} r="13" fill="url(#up-glow)" />
            <path d={`M${x + w * 0.55} ${y}v6.500`} stroke="#5b3410" strokeWidth="0.600" /><path d={`M${x + w * 0.55 - 3} ${y + 9}q3-5 6 0z`} fill="#fff3c4" stroke="#a5661c" strokeWidth="0.400" />
            {item === 0 && <g fill="#2f5a3c"><path d={`M${r - 14} 41q-5-3-4-9q4 2 4 6q1-6 5-7q1 6-3 10z`} /><path d={`M${r - 16.500} 41h5l-.8 4h-3.400z`} fill="#9c5a38" /></g>}
            {item === 1 && <g><path d={`M${x + 10} 45v-5q0-2 2-2h11q2 0 2 2v5z`} fill="#6a4a8c" /><path d={`M${x + 12} 41.500h11`} stroke="#a98bd0" strokeWidth="0.800" /></g>}
            {item === 2 && <g><rect x={x + 9.5} y={y + 11} width="7" height="6" fill="#fdf2d8" stroke="#7a4a1c" strokeWidth="0.600" /><path d={`M${x + 10.2} ${y + 16}l2-3 1.300 1.600 1.100-1 1.400 2.400z`} fill="#6f9a86" /></g>}
            {[0, 1].map((s) => {
              const a = s ? r - 1.8 - cw : x + 1.8;
              return <g key={s}><path d={`M${a} ${y}h${cw}q${s ? -2 : 0} 14 ${s ? -0 : -2} ${h}H${a + (s ? 2 : 0)}z`} fill={cloth} />{[0.25, 0.5, 0.78].map((k) => <path key={k} d={`M${a + cw * k} ${y}v${h}`} stroke={fold} strokeWidth="0.700" opacity="0.6" />)}</g>;
            })}
          </>
        ) : (
          <>
            <path d={`M${x + 11} ${y}v${h * 0.62}L${x} 47M${r - 11} ${y}v${h * 0.62}L${r} 47M${x + 11} ${y + h * 0.62}h${w - 22}`} fill="none" stroke="#a9b9d6" strokeOpacity="0.28" strokeWidth="0.700" />
            <path d={`M${x + 11} ${y + h * 0.62}h${w - 22}L${r} 47H${x}z`} fill="#fff" opacity="0.06" />
          </>
        )}
        <rect x={x} y={y} width={w} height="6" fill="url(#up-shade)" />
        <path d={`M${x + 3} ${y}h${w * 0.3}L${x + w * 0.02} 45H${x - 8}z`} fill="#fff" opacity={lived ? 0.2 : 0.3} /><path d={`M${x + w * 0.46} ${y}h3.500L${x + w * 0.2} 47h-3.500z`} fill="#fff" opacity={lived ? 0.16 : 0.24} />
      </svg>
      {(wide ? [1 / 3, 2 / 3] : [0.5]).map((k) => <g key={k}><rect x={x + w * k - 0.9} y={y + 1} width="1.800" height={h - 2} fill="#f3eee4" /><path d={`M${x + w * k + 1} ${y + 1.8}v${h - 3.6}`} stroke="#000" strokeOpacity="0.28" strokeWidth="0.500" /></g>)}
      {lived && <g><path d="M46 43q-1-5 2-7q1 3 1.500 4q1-4 4-5q0 4-1.500 6q2-1.500 4-1q-1 2-3 3z" fill="#3f8056" /><path d="M47.500 40q.5-2 1-2.500" stroke="#8fd0a4" strokeWidth="0.6" fill="none" /></g>}
      {/* balcony: glass, brushed rail, slab, and the shade under it */}
      <rect x="4" y="43.500" width="56" height="9" fill="url(#up-rail)" /><path d="M8 52.500l9-9h4l-9 9z" fill="#fff" opacity="0.35" />
      {[4.5, 23, 41, 59.5].map((k) => <path key={k} d={`M${k} 43v9.500`} stroke="#8c95a8" strokeWidth="0.900" />)}
      <rect x="3" y="42" width="58" height="1.700" rx="0.800" fill="url(#gl-steel)" />
      <rect y="52.500" width="64" height="4.500" fill="#e3d7c6" /><path d="M0 52.700h64" stroke="#fff" strokeOpacity="0.8" strokeWidth="0.500" />
      <rect x="4" y="53.900" width="56" height="1.700" rx="0.850" className="up-led" />
      <rect y="57" width="64" height="7" fill="url(#up-under)" />
      {floor === 0 && <g><rect y="60" width="64" height="4" fill="#8d8478" /><path d="M0 60h64" stroke="#c9c0b2" strokeWidth="0.500" /><path d="M46 61q-1-6 4-7q5-2 7 2q5 0 4 5z" fill="#3f7a52" /><path d="M49 57q3-3 6-1" stroke="#79b58a" strokeWidth="0.900" fill="none" /></g>}
      <rect width="64" height="64" fill="url(#up-light)" />
    </svg>
  );
}

export function PortraitDefs() {
  const lg = (id: string, s: [number, string, number?][], v = [0, 0, 0, 1]) => <linearGradient id={id} x1={v[0]} y1={v[1]} x2={v[2]} y2={v[3]}>{s.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a ?? 1} />)}</linearGradient>;
  return (
    <>
      {lg("up-wall", [[0, "#f1e8da"], [1, "#cfc0ac"]], [0, 0, 0.6, 1])}
      {lg("up-sky", [[0, "#6fa6dc"], [1, "#d5e9f7"]])}
      {lg("up-shade", [[0, "#1c1020", 0.42], [1, "#1c1020", 0]])}
      {lg("up-under", [[0, "#2a1c12", 0.5], [1, "#2a1c12", 0.05]])}
      {lg("up-warm", [[0, "#ffe6a4"], [0.55, "#f6b75c"], [1, "#b8692a"]])}
      {lg("up-cool", [[0, "#7f93b8"], [0.4, "#3f4c6e"], [1, "#1c2238"]], [0, 0, 0.5, 1])}
      {lg("up-rail", [[0, "#e8f3fa", 0.62], [1, "#a7bccb", 0.42]])}
      {lg("up-light", [[0, "#ffffff", 0.24], [0.45, "#ffffff", 0], [1, "#1a0f30", 0.2]], [0, 0, 1, 1])}
      <radialGradient id="up-glow"><stop offset="0" stopColor="#fffbe0" stopOpacity="0.95" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
      {lg("foil", [[0, "#8f661a"], [0.22, "#f9e3a0"], [0.4, "#b4842c"], [0.58, "#fff2c2"], [0.78, "#a8761f"], [1, "#e8c66e"]], [0, 0, 1, 1])}
      {lg("mc-green", [[0, "#5fbf8d"], [0.5, "#1f7a52"], [1, "#0e4a31"]], [0, 0, 1, 1])}
      {lg("mc-violet", [[0, "#8f77d8"], [0.5, "#4c329c"], [1, "#291667"]], [0, 0, 1, 1])}
      {lg("mc-red", [[0, "#dd8d84"], [0.5, "#a23a38"], [1, "#651c22"]], [0, 0, 1, 1])}
      {lg("mc-note", [[0, "#e4f0dc"], [0.5, "#b9d3b4"], [1, "#8fb394"]], [0, 0, 1, 1])}
      <pattern id="up-brick" width="9" height="5" patternUnits="userSpaceOnUse"><path d="M0 .2h9M0 2.7h9M.2 0v2.500M4.700 2.500v2.500" stroke="#7a6248" strokeOpacity="0.32" strokeWidth="0.35" fill="none" /><path d="M0 .6h9M0 3.1h9" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.25" /></pattern>
      {/* rubber never prints a clean edge */}
      <filter id="ink" x="-6%" y="-12%" width="112%" height="124%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="1.700" result="d" /><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="9" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.200 2.700" /><feComposite in="d" operator="in" /></filter>
    </>
  );
}
