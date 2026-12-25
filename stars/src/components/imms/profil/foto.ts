/** Potong foto jadi persegi 480 px JPEG di browser (juga membuang data lokasi di foto). Klien saja. */
export async function potongFoto(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  const sisi = Math.min(bmp.width, bmp.height), u = Math.min(480, sisi), c = document.createElement("canvas");
  c.width = u; c.height = u;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, u, u); // PNG tembus pandang
  g.drawImage(bmp, (bmp.width - sisi) / 2, (bmp.height - sisi) / 3, sisi, sisi, 0, 0, u, u);
  bmp.close();
  return new Promise((ya, tidak) => c.toBlob((b) => (b ? ya(b) : tidak(new Error("gagal"))), "image/jpeg", 0.86));
}
