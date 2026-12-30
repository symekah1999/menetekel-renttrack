/** A small etched plate on the edge of a section. It repeats a real reading, never a made-up one. */
export function Hud({ children }: { children: React.ReactNode }) {
  return <span className="hud" aria-hidden>{children}</span>;
}
