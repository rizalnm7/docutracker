/** Perkecil foto di browser: sisi terpanjang 1800px, JPEG, target ±350 KB. */
export async function compressImage(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  let out: Blob | null = null;
  for (const [side, quality] of [[1800, 0.75], [1800, 0.65], [1600, 0.6], [1400, 0.55]]) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    out = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (out && out.size <= 350_000) break;
  }
  if (!out) throw new Error("Foto tidak bisa diproses");
  return out;
}
