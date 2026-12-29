/**
 * The shader library. Real lighting filters, used by name from optics.css:
 *
 *   fx-emboss   raises vector art: its own outline becomes a surface and the lamp lights it
 *   fx-live     the same, with a lamp that follows the pointer (one object at a time)
 *   fx-wax      soft, uneven sealing wax
 *   fx-ink      a rubber stamp: wavering edge, starved patches, a little bleed
 *   fx-refract  bends what lies behind a glass block near its rim
 *
 * Kept to small objects on purpose. Large surfaces use the same kind of
 * lighting baked into image tiles, so scrolling never re-runs a filter.
 */
const BEVEL = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20width%3D%27100%27%20height%3D%27100%27%20preserveAspectRatio%3D%27none%27%20viewBox%3D%270%200%20100%20100%27%3E%3Cdefs%3E%3ClinearGradient%20id%3D%27x%27%3E%3Cstop%20offset%3D%270%27%20stop-color%3D%27%23f00%27/%3E%3Cstop%20offset%3D%27.12%27%20stop-color%3D%27%23800000%27/%3E%3Cstop%20offset%3D%27.88%27%20stop-color%3D%27%23800000%27/%3E%3Cstop%20offset%3D%271%27%20stop-color%3D%27%23000%27/%3E%3C/linearGradient%3E%3ClinearGradient%20id%3D%27y%27%20x1%3D%270%27%20y1%3D%270%27%20x2%3D%270%27%20y2%3D%271%27%3E%3Cstop%20offset%3D%270%27%20stop-color%3D%27%230f0%27/%3E%3Cstop%20offset%3D%27.16%27%20stop-color%3D%27%23008000%27/%3E%3Cstop%20offset%3D%27.84%27%20stop-color%3D%27%23008000%27/%3E%3Cstop%20offset%3D%271%27%20stop-color%3D%27%23000%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%27100%27%20height%3D%27100%27%20fill%3D%27url%28%23x%29%27/%3E%3Crect%20width%3D%27100%27%20height%3D%27100%27%20fill%3D%27url%28%23y%29%27%20style%3D%27mix-blend-mode%3Ascreen%27/%3E%3C/svg%3E";

export default function OpticsDefs() {
  const lit = { colorInterpolationFilters: "sRGB" as const };
  return (
    <>
      <filter id="fx-emboss" x="-10%" y="-10%" width="125%" height="125%" {...lit}>
        <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="h" />
        <feSpecularLighting in="h" surfaceScale="2.4" specularConstant="0.85" specularExponent="24" lightingColor="#fffaf0" result="s"><feDistantLight azimuth="225" elevation="42" /></feSpecularLighting>
        <feComposite in="s" in2="SourceAlpha" operator="in" result="s" />
        <feDiffuseLighting in="h" surfaceScale="1.6" diffuseConstant="1.18" lightingColor="#ffffff" result="d"><feDistantLight azimuth="225" elevation="58" /></feDiffuseLighting>
        <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" k2="0.04" k3="0" k4="0" result="b" />
        <feComposite in="b" in2="s" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" result="c" />
        <feComposite in="c" in2="SourceAlpha" operator="in" />
      </filter>
      <filter id="fx-live" x="-10%" y="-10%" width="125%" height="125%" {...lit}>
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="5" result="t" />
        <feGaussianBlur in="SourceAlpha" stdDeviation="1" result="h" />
        <feComposite in="h" in2="t" operator="arithmetic" k1="0.35" k2="0.8" k3="0" k4="0" result="h" />
        <feSpecularLighting in="h" surfaceScale="3.2" specularConstant="1.15" specularExponent="18" lightingColor="#fff3d0" result="s"><fePointLight id="fx-lamp" x="20" y="10" z="46" /></feSpecularLighting>
        <feComposite in="s" in2="SourceAlpha" operator="in" result="s" />
        <feComposite in="SourceGraphic" in2="s" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0" />
      </filter>
      <filter id="fx-wax" x="-12%" y="-12%" width="130%" height="130%" {...lit}>
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="8" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="g" />
        <feColorMatrix in="g" type="luminanceToAlpha" result="l" /><feGaussianBlur in="l" stdDeviation="0.7" result="h" />
        <feSpecularLighting in="h" surfaceScale="4" specularConstant="0.9" specularExponent="20" lightingColor="#ffe3d8" result="s"><feDistantLight azimuth="225" elevation="46" /></feSpecularLighting>
        <feComposite in="s" in2="g" operator="in" result="s" /><feComposite in="g" in2="s" operator="arithmetic" k1="0" k2="1" k3="0.65" k4="0" />
      </filter>
      <filter id="fx-ink" x="-8%" y="-16%" width="116%" height="132%" {...lit}>
        <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.9" result="d" />
        <feMorphology in="d" operator="dilate" radius="0.7" result="f" /><feGaussianBlur in="f" stdDeviation="0.9" result="f" /><feComponentTransfer in="f" result="bleed"><feFuncA type="linear" slope="0.26" /></feComponentTransfer>
        <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="3" seed="9" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.75" result="dry" /><feComposite in="d" in2="dry" operator="in" result="ink" />
        <feMerge><feMergeNode in="bleed" /><feMergeNode in="ink" /></feMerge>
      </filter>
      {/* a map of the bevel: neutral in the middle, bending inward at the rim */}
      <filter id="fx-refract" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" {...lit}>
        <feImage href={BEVEL} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="m" />
        <feDisplacementMap in="SourceGraphic" in2="m" scale="0.24" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </>
  );
}
