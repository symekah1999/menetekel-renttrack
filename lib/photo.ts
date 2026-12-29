"use client";

/** Shrink a photo to about 1000 pixels so it is quick to send on mobile data. Returns a JPEG data URL. */
export async function shrinkPhoto(file: File, side = 1000, limit = 380_000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file is not a picture this phone can open.")); i.src = url; });
    let s = side;
    for (let i = 0; i < 6; i++) {
      const k = Math.min(1, s / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", 0.75);
      if (out.length <= limit) return out;
      s *= 0.75;
    }
    throw new Error("That picture is too large. Try taking it again.");
  } finally { URL.revokeObjectURL(url); }
}
