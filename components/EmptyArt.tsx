/** A small scene for a page with nothing on it. The sentence below it still does the talking. */
export default function EmptyArt({ kind }: { kind: "clear" | "tools" | "ledger" | "search" | "month" }) {
  return (
    <svg className="empty-art" width="168" height="112" viewBox="0 0 168 112" aria-hidden focusable="false">
      <ellipse cx="84" cy="100" rx="66" ry="8" fill="url(#gl-contact)" />
      {kind === "clear" && <>
        <circle cx="130" cy="24" r="10" fill="url(#gl-lamp)" /><circle cx="130" cy="24" r="22" fill="url(#up-glow)" opacity="0.6" />
        <path d="M122 34l16-7v66l-16 7z" fill="#a08f7c" /><path d="M46 34l76-4v70H46z" fill="url(#up-wall)" /><path d="M42 34l16-8h80l-14 8-80 4z" fill="url(#gl-enamel)" /><rect x="46" y="38" width="76" height="6" fill="url(#up-shade)" />
        {[46, 64, 82].map((y, r) => [52, 69, 86, 103].map((x, c) => r === 2 && c === 1 ? <path key={x} d="M69 82h12v18H69z" fill="url(#gl-enamel-d)" /> : <g key={x}><rect x={x} y={y} width="12" height="11" rx="1" fill="#fff" /><rect x={x + 1} y={y + 1} width="10" height="9" fill="url(#up-warm)" /><path d={`M${x + 2} ${y + 10}l5-9h2l-5 9z`} fill="#fff" opacity="0.4" /></g>))}
      </>}
      {kind === "tools" && <>
        <rect x="26" y="8" width="116" height="84" rx="6" fill="#c69f6e" /><rect x="26" y="8" width="116" height="84" rx="6" fill="url(#up-light)" />
        {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={36 + (i % 8) * 13.8} cy={18 + Math.floor(i / 8) * 16} r="1.300" fill="#5d3f1c" opacity="0.55" />)}
        <g transform="translate(3 4)" opacity="0.3" fill="#2a1705"><path d="M56 22h6v52h-6z" /><path d="M94 40h7v38h-7z" /></g>
        <path d="M53 27a10 10 0 0 1 4-8v8l4 2 4-2v-8a10 10 0 0 1-1 17v34a4.500 4.500 0 0 1-7 0V36a10 10 0 0 1-4-9z" fill="url(#gl-steel)" stroke="#566077" strokeWidth="0.800" /><circle cx="60.500" cy="68" r="1.700" fill="#3a4155" />
        <path d="M93 34h7v44a3.500 3.500 0 0 1-7 0z" fill="url(#gl-brass-d)" /><path d="M82 22h22c6 0 9 3 11 8-5-3-8-2-9 4H82z" fill="url(#gl-steel)" stroke="#566077" strokeWidth="0.800" />
      </>}
      {kind === "ledger" && <>
        <path d="M22 30c20-9 44-9 62 2 18-11 42-11 62-2v62c-20-8-44-8-62 3-18-11-42-11-62-3z" fill="url(#gl-enamel)" /><path d="M27 27c19-8 41-7 57 3v62c-16-9-38-10-57-3z" fill="url(#gl-paper)" /><path d="M141 27c-19-8-41-7-57 3v62c16-9 38-10 57-3z" fill="#fff" /><path d="M84 30v62" stroke="#1a1040" strokeOpacity="0.25" strokeWidth="2.500" />
        {[42, 52, 62, 72].map((y) => <path key={y} d={`M34 ${y}c14-4 28-3 42 2M92 ${y + 2}c14-5 28-6 42-2`} stroke="#b7aed2" strokeWidth="0.900" fill="none" />)}
        <path d="M104 78 138 22l6 4-34 56-7 4z" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.600" /><path d="m104 78-1 8 7-4z" fill="#2a1c12" />
      </>}
      {kind === "search" && <>
        <rect x="34" y="8" width="66" height="90" rx="3" fill="url(#gl-enamel)" /><rect x="41" y="15" width="52" height="34" rx="2" fill="#2d1b70" opacity="0.5" /><rect x="41" y="55" width="52" height="37" rx="2" fill="#2d1b70" opacity="0.5" /><rect x="57" y="24" width="20" height="13" rx="2" fill="url(#gl-steel)" stroke="#566077" strokeWidth="0.600" /><circle cx="91" cy="56" r="3" fill="url(#gl-brass)" />
        <path d="m118 74 18 19" stroke="url(#gl-brass-d)" strokeWidth="8" strokeLinecap="round" /><circle cx="104" cy="58" r="22" fill="#dcecf7" opacity="0.55" /><circle cx="104" cy="58" r="22" fill="none" stroke="url(#gl-steel)" strokeWidth="5" /><path d="M90 52a16 16 0 0 1 12-10" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
      </>}
      {kind === "month" && <>
        <rect x="42" y="16" width="84" height="80" rx="6" fill="#b9b2d2" /><rect x="38" y="12" width="84" height="80" rx="6" fill="url(#gl-paper)" /><path d="M38 18a6 6 0 0 1 6-6h72a6 6 0 0 1 6 6v14H38z" fill="url(#gl-enamel)" />{[56, 104].map((x) => <rect key={x} x={x - 2.5} y="5" width="5" height="15" rx="2.500" fill="url(#gl-steel)" stroke="#566077" strokeWidth="0.500" />)}
        {Array.from({ length: 21 }, (_, i) => <rect key={i} x={46 + (i % 7) * 10} y={42 + Math.floor(i / 7) * 15} width="7" height="9" rx="1.500" fill={i === 4 ? "url(#gl-lamp)" : "#cfc8e2"} />)}
        <g transform="translate(112 60)"><circle cx="12" cy="10" r="10" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.600" /><circle cx="12" cy="8" r="3.500" fill="#4d300a" /><path d="M9 19h6v20h-6zM15 30h5v3h-5zM15 35h4v3h-4z" fill="url(#gl-brass)" /></g>
      </>}
    </svg>
  );
}
