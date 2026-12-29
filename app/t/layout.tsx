import type { Metadata } from "next";

// A tenant's private page: keep it out of search engines, and never pass its address on.
export const metadata: Metadata = { title: "My rent | Menetekel Apartments", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function TenantLayout({ children }: { children: React.ReactNode }) { return children; }
