import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/figtree";
import "./globals.css";
// The look and feel (stone, porcelain, enamel, light). Remove this line to go back to the plain design.
import "./material.css";
// Money and property: receipt paper, door plates, status lamps, lit charts. Sits on top of material.css.
import "./strongroom.css";
// Fine surface work: card stock, foil, ink, the light under the cursor, controls. The last layer.
import "./craft.css";
// Signature work: tilt and sheen, security printing, the lit elevation, machined controls, celebrations.
import "./signature.css";
// The studio: lit textures, one lamp at 45 degrees, thickness, sockets and carved fields.
import "./studio.css";
// Optics: lighting filters, glass with thickness, the moving lamp, print artefacts.
import "./optics.css";
// The drafting plate behind everything, the machined chassis, and the instruments.
import "./stem.css";
// The living canvas and the frosted panels in front of it.
import "./field.css";
import PwaRegister from "@/components/PwaRegister";
import { GlyphDefs } from "@/components/Glyphs";

export const metadata: Metadata = {
  title: "Menetekel Apartments — RentTrack",
  description:
    "Rent collection for Menetekel Apartments, Nairobi. 5 floors, 34 units, M-Pesa prompts, a payments ledger, and monthly and cumulative reports.",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Menetekel" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1d2230" },
    { media: "(prefers-color-scheme: dark)", color: "#11151f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          // Apply a saved Light/Dark choice before first paint, so the page never flashes the wrong theme.
          dangerouslySetInnerHTML={{
            __html: "try{var t=localStorage.getItem('menetekel:theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t);if(localStorage.getItem('menetekel:calm')==='1')document.documentElement.setAttribute('data-calm','')}catch(e){}",
          }}
        />
      </head>
      <body>
        <GlyphDefs />
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
