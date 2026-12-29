/** "KSh 5,150" with the currency quiet and the number loud. Rounds as before. */
export default function Ksh({ n }: { n: number }) {
  return <><small className="cur">KSh</small> {Math.round(n).toLocaleString()}</>;
}
