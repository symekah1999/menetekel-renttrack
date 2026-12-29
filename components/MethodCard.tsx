import type { Payment } from "@/lib/ledger";

/** How the money came, as the thing itself: a card, a banknote, a statement. Words beside it say the same. */
export default function MethodCard({ source, size = 46 }: { source: Payment["source"]; size?: number }) {
  const chip = <g><rect x="5" y="9.500" width="7" height="5.500" rx="1.200" fill="url(#gl-brass)" stroke="#7a5210" strokeWidth="0.300" /><path d="M5 12.200h7M8.500 9.500v5.500" stroke="#7a5210" strokeWidth="0.350" /></g>;
  const card = (fill: string) => <><rect x="0.500" y="0.500" width="45" height="28" rx="3.500" fill={`url(#${fill})`} /><path d="M0 20C12 8 30 26 46 6v19a3.500 3.500 0 0 1-3.500 3.500h-39A3.500 3.500 0 0 1 0 25z" fill="#000" opacity="0.13" /><path d="M3 1h40" stroke="#fff" strokeOpacity="0.65" strokeWidth="0.700" /></>;
  return (
    <svg className="mcard" width={size} height={size * 0.63} viewBox="0 0 46 29" aria-hidden focusable="false">
      {source === "stk" && <>{card("mc-green")}{chip}<g fill="none" stroke="#fff" strokeWidth="1.100" strokeLinecap="round"><rect x="32" y="5" width="8" height="14.500" rx="1.800" /><path d="M35 16.800h2" /><path d="M29.500 9.500q-1.800 2.700 0 5.500M27 8q-2.800 4.200 0 8.500" opacity="0.75" /></g><path d="M5 23.500h14" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.300" strokeDasharray="2.600 1.200" /></>}
      {source === "c2b" && <>{card("mc-violet")}{chip}<path d="M5 20.500h22" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.900" strokeDasharray="1.400 1 1.400 1 1.400 3" /><path d="M5 25h11" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.200" /><circle cx="37" cy="9.500" r="4.200" fill="url(#foil)" /></>}
      {source === "manual" && <><rect x="2.500" y="3" width="42" height="25" rx="1.200" fill="#7d9f82" transform="rotate(3 23 15)" /><rect x="0.500" y="1.500" width="44.500" height="25" rx="1.200" fill="url(#mc-note)" stroke="#5e8568" strokeWidth="0.500" /><rect x="2.500" y="3.500" width="40.500" height="21" fill="none" stroke="#3f6b4c" strokeWidth="0.500" /><circle cx="22.800" cy="14" r="7" fill="#e9f3e2" stroke="#3f6b4c" strokeWidth="0.600" /><path d="M19.500 18v-7l3.500-1.200V18M23 12l3 .8V18M18.500 18h8.500" fill="none" stroke="#2c5a3b" strokeWidth="0.900" /><path d="M5 8c4 4 6-3 9 1M32 19c3-4 6 3 9-1" stroke="#3f6b4c" strokeWidth="0.500" fill="none" /><path d="M35.500 2v24" stroke="url(#foil)" strokeWidth="1.200" /></>}
      {source === "csv" && <><rect x="8" y="1" width="30" height="27.500" rx="1.200" fill="url(#gl-paper)" stroke="#a49cc0" strokeWidth="0.500" /><rect x="8" y="1" width="30" height="5" rx="1.200" fill="url(#mc-violet)" />{[10, 14, 18, 22].map((y) => <path key={y} d={`M11.500 ${y}h11M29 ${y}h5.500`} stroke={y === 22 ? "#1f7a52" : "#8d86a8"} strokeWidth="1.300" strokeLinecap="round" />)}</>}
      {source === "reversal" && <>{card("mc-red")}<path d="M17 9.500 12 14.500l5 5M12.500 14.500H29a4.500 4.500 0 0 1 0 9h-3" fill="none" stroke="#fff" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" /></>}
    </svg>
  );
}
