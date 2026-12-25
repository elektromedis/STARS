/** Menilai apakah warna teks CSS terang (artinya latarnya gelap). null bila bening atau tidak dikenal. */
export function teksTerang(warna: string): boolean | null {
  const a = (warna.match(/-?[\d.]+%?/g) ?? []).map((x) => (x.endsWith("%") ? parseFloat(x) / 100 : Number(x)));
  if (a.length < 3 || a.some(Number.isNaN) || (a.length > 3 && a[3] < 0.1)) return null;
  if (/^(ok)?l(ab|ch)\(/.test(warna)) return (a[0] > 1 ? a[0] / 100 : a[0]) > 0.6;
  const skala = warna.startsWith("color(") ? 255 : 1;
  return (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) * skala > 140;
}
