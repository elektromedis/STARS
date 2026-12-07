/**
 * Cache singkat di memori proses server, untuk ringkasan berat yang dibaca di setiap pembukaan dashboard.
 * - Hasil disimpan `ttlMs` (bawaan 60 dtk) per kunci; permintaan bersamaan berbagi satu perhitungan.
 * - Galat tidak disimpan (permintaan berikutnya menghitung ulang).
 * Hasil dibagi antar-permintaan: pemanggil tidak boleh mengubah objek yang dikembalikan.
 */
const simpan = new Map<string, { sampai: number; nilai: Promise<unknown> }>();

export function sekejap<T>(kunci: string, hitung: () => Promise<T>, ttlMs = 60_000): Promise<T> {
  const kini = Date.now();
  const ada = simpan.get(kunci);
  if (ada && ada.sampai > kini) return ada.nilai as Promise<T>;
  const nilai = hitung();
  simpan.set(kunci, { sampai: kini + ttlMs, nilai });
  nilai.catch(() => { if (simpan.get(kunci)?.nilai === nilai) simpan.delete(kunci); });
  if (simpan.size > 200) for (const [k, v] of simpan) if (v.sampai <= kini) simpan.delete(k);
  return nilai;
}
