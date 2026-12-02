/**
 * Pencocokan alat SIMGPS ↔ STARS. Barcode STARS (Alat.kode) adalah acuan; TIDAK PERNAH membuat alat baru otomatis.
 * Urutan: (1) tautan yang sudah ada → (2) barcode ternormalisasi = kode STARS ternormalisasi → (3) nomor seri + merk persis,
 * tepat satu kandidat → (4) PENDING_REVIEW. Murni (tanpa I/O) agar mudah diuji.
 */
import { normBarcode, normKunci } from "./normalize";

export type AlatRingkas = { id: number; kode: string; merek: string | null; nomorSeri: string | null };
export type TautanAda = { simgpsInventoryId: string; alatId: number | null; matchStatus: string; matchMethod: string | null };
export type HasilCocok = { alatId: number | null; matchMethod: string | null; matchStatus: "MATCHED" | "PENDING_REVIEW" | "IGNORED"; alasan?: string };

export class Pencocok {
  private perKode = new Map<string, AlatRingkas[]>();
  private perSeriMerk = new Map<string, AlatRingkas[]>();
  private terpakai = new Map<number, string>(); // alatId → simgpsInventoryId

  constructor(alat: AlatRingkas[], private tautan: Map<string, TautanAda>) {
    for (const a of alat) {
      const k = normBarcode(a.kode); if (k) this.perKode.set(k, [...(this.perKode.get(k) ?? []), a]);
      const s = normKunci(a.nomorSeri), m = normKunci(a.merek);
      if (s && m) this.perSeriMerk.set(`${s}|${m}`, [...(this.perSeriMerk.get(`${s}|${m}`) ?? []), a]);
    }
    for (const t of tautan.values()) if (t.alatId && t.matchStatus === "MATCHED") this.terpakai.set(t.alatId, t.simgpsInventoryId);
  }

  cocokkan(r: { id: string; barcodeNorm: string | null; serial: string | null; merk: string | null }): HasilCocok {
    const ada = this.tautan.get(r.id);
    if (ada && (ada.matchStatus === "IGNORED" || (ada.matchStatus === "MATCHED" && ada.alatId))) return { alatId: ada.alatId, matchMethod: ada.matchMethod, matchStatus: ada.matchStatus as HasilCocok["matchStatus"] };
    const pakai = (a: AlatRingkas, matchMethod: string): HasilCocok => {
      const lain = this.terpakai.get(a.id);
      if (lain && lain !== r.id) return { alatId: null, matchMethod: null, matchStatus: "PENDING_REVIEW", alasan: `alat ${a.kode} sudah tertaut ke ID SIMGPS ${lain}` };
      this.terpakai.set(a.id, r.id);
      return { alatId: a.id, matchMethod, matchStatus: "MATCHED" };
    };
    const bc = r.barcodeNorm ? this.perKode.get(r.barcodeNorm) ?? [] : [];
    if (bc.length === 1) return pakai(bc[0], "BARCODE");
    const s = normKunci(r.serial), m = normKunci(r.merk);
    const sm = s && m ? this.perSeriMerk.get(`${s}|${m}`) ?? [] : [];
    if (sm.length === 1) return pakai(sm[0], "SERIAL_BRAND");
    return { alatId: null, matchMethod: null, matchStatus: "PENDING_REVIEW", alasan: bc.length > 1 ? "barcode cocok dengan lebih dari satu alat" : sm.length > 1 ? "nomor seri + merk cocok dengan lebih dari satu alat" : "tidak ada kandidat" };
  }
}

/**
 * Aturan pembaruan field alat yang MATCHED: hanya ditulis bila nilai STARS saat ini = nilai yang terakhir ditulis sinkron
 * (artinya belum diubah manual), atau STARS masih kosong. Bila berbeda → konflik (tidak ditimpa, dilaporkan).
 */
export function rencanaField(
  sekarang: Record<string, unknown>, terakhir: Record<string, unknown> | null, baru: Record<string, unknown>,
): { ubah: Record<string, unknown>; konflik: { field: string; stars: unknown; simgps: unknown }[]; catat: Record<string, unknown> } {
  const ubah: Record<string, unknown> = {}, konflik: { field: string; stars: unknown; simgps: unknown }[] = [], catat: Record<string, unknown> = { ...(terakhir ?? {}) };
  const sama = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());
  for (const [f, v] of Object.entries(baru)) {
    if (v == null || v === "") continue; // nilai kosong di SIMGPS tidak menghapus data STARS
    const kini = sekarang[f] ?? null;
    if (sama(kini, v)) { catat[f] = v; continue; }
    const kosong = kini == null || kini === "";
    const belumDiubah = terakhir != null && f in terakhir && sama(kini, terakhir[f]);
    if (kosong || belumDiubah) { ubah[f] = v; catat[f] = v; }
    else konflik.push({ field: f, stars: kini, simgps: v });
  }
  return { ubah, konflik, catat };
}
