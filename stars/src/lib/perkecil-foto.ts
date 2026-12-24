/**
 * Foto ponsel sering > 5 MB: perkecil di browser (sisi terpanjang 1600 px, JPEG) sebelum dikirim. Klien saja.
 * `selalu`: foto kecil pun diperiksa, jadi tidak ada foto > 1600 px yang tersimpan.
 */
export async function perkecilFoto(f: File, selalu = false): Promise<File> {
  if (!selalu && f.size <= 1.5 * 1024 * 1024) return f;
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob && (s < 1 || blob.size < f.size) ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}
