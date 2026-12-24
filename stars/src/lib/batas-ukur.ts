/**
 * Pembanding hasil ukur inspeksi dengan batasnya (naskah F05: "pembandingan hasil ukur dengan batas").
 * Batas berasal dari templat lembar kerja Pedoman Kemenkes 2021, mis. "≤0,5 Ω", "≤100/500 µA grounded/un-grounded",
 * atau batas uji kinerja yang ditulis teknisi, mis. "95–105" dan "100 ± 5%". Modul murni: dipakai formulir & server.
 */
export type Putusan = "lolos" | "gagal" | "periksa";
export type Batas = { min?: number; max?: number; maksKeras?: number; ketat?: boolean; satuan: string };

const ANGKA = String.raw`[-+]?\d+(?:[.,]\d+)*`;

/** Angka tulisan Indonesia/Inggris. "1.000" atau "1,000" ambigu (ribuan atau desimal) → null agar tidak salah lolos. */
export function bacaAngka(t: string): number | null {
  const s = t.trim().replace(/\s+/g, "");
  if (!/^[-+]?\d+(?:[.,]\d+)*$/.test(s)) return null;
  const pemisah = s.match(/[.,]/g) ?? [];
  if (pemisah.length === 0) return Number(s);
  const akhir = pemisah[pemisah.length - 1];
  if (pemisah.length === 1) return /^[-+]?[1-9]\d{0,2}[.,]\d{3}$/.test(s) ? null : Number(s.replace(",", "."));
  if (new Set(pemisah).size === 1) return Number(s.replace(/[.,]/g, "")); // 1.000.000
  return Number(s.slice(0, s.lastIndexOf(akhir)).replace(/[.,]/g, "") + "." + s.slice(s.lastIndexOf(akhir) + 1));
}

const rapiSatuan = (t: string) => t.toLowerCase().replace(/μ/g, "µ").replace(/ohm/g, "ω").replace(/\b(un-?grounded|grounded)\b|\//g, "").replace(/^ua$/, "µa").replace(/\s+/g, "").trim();

export function bacaBatas(kriteria: string): Batas | null {
  const k = kriteria.trim().replace(/<=/g, "≤").replace(/>=/g, "≥");
  let m = new RegExp(`^([≤<≥>])\\s*(${ANGKA})(?:\\s*/\\s*(${ANGKA}))?\\s*(.*)$`).exec(k);
  if (m) {
    const a = bacaAngka(m[2]), b = m[3] ? bacaAngka(m[3]) : null, satuan = rapiSatuan(m[4]);
    if (a == null || (m[3] && b == null)) return null;
    const ketat = m[1] === "<" || m[1] === ">";
    if (m[1] === "≥" || m[1] === ">") return { min: a, ketat, satuan };
    return { max: a, ketat, satuan, ...(b != null && b > a ? { maksKeras: b } : {}) };
  }
  m = new RegExp(`^(${ANGKA})\\s*(?:±|\\+/-)\\s*(${ANGKA})\\s*(%?)\\s*(.*)$`).exec(k);
  if (m) {
    const a = bacaAngka(m[1]), t = bacaAngka(m[2]);
    if (a == null || t == null) return null;
    const d = m[3] ? Math.abs(a) * (t / 100) : t;
    return { min: a - d, max: a + d, satuan: rapiSatuan(m[4]) };
  }
  m = new RegExp(`^(${ANGKA})\\s*(?:–|—|-|s\\.?d\\.?|sampai)\\s*(${ANGKA})\\s*(.*)$`, "i").exec(k);
  if (m) {
    const a = bacaAngka(m[1]), b = bacaAngka(m[2]);
    return a == null || b == null || b < a ? null : { min: a, max: b, satuan: rapiSatuan(m[3]) };
  }
  return null;
}

/**
 * null = belum diukur; "periksa" = tidak dapat diputuskan otomatis (batas bukan angka, satuan berbeda, angka tidak
 * terbaca, atau nilai di antara dua batas grounded/un-grounded) → teknisi menetapkan sendiri.
 */
export function nilaiUkur(ukur: string, kriteria: string): Putusan | null {
  if (!ukur.trim()) return null;
  const b = bacaBatas(kriteria);
  const m = new RegExp(`^(${ANGKA})\\s*(.*)$`).exec(ukur.trim());
  const v = m ? bacaAngka(m[1]) : null;
  if (!b || v == null) return "periksa";
  const satuan = rapiSatuan(m![2]);
  if (satuan && satuan !== b.satuan) return "periksa";
  const e = 1e-9;
  if (b.min != null && (b.ketat ? v <= b.min + e : v < b.min - e)) return "gagal";
  if (b.max != null && (b.ketat ? v >= b.max - e : v > b.max + e)) return b.maksKeras != null && v <= b.maksKeras + e ? "periksa" : "gagal";
  return "lolos";
}

/** Batas baku keselamatan listrik bila alat tidak punya templat (sama dengan 112 dari 114 templat Kemenkes 2021). */
export const UKUR_BAKU: { parameter: string; kriteria: string }[] = [
  { parameter: "Ground Resistance", kriteria: "≤0,5 Ω" },
  { parameter: "Touch Current", kriteria: "≤500 µA" },
  { parameter: "Chassis Leakage Current (installed equipment)", kriteria: "≤10 mA" },
  { parameter: "Lead-to-Ground Leakage Current", kriteria: "≤100/500 µA grounded/un-grounded" },
];
/** Nama Indonesia untuk formulir. */
export const NAMA_UKUR: Record<string, string> = {
  "Ground Resistance": "Resistansi pembumian", "Touch Current": "Arus sentuh",
  "Chassis Leakage Current (installed equipment)": "Arus bocor sasis (alat terpasang tetap)", "Lead-to-Ground Leakage Current": "Arus bocor lead ke tanah",
};

/** `kelompok`: listrik = uji keamanan listrik, kinerja = uji unjuk kerja. `hasil` = putusan akhir setelah ditetapkan teknisi. */
export type BarisUkur = { kelompok: "listrik" | "kinerja"; parameter: string; kriteria: string; ukur: string; hasil: "pass" | "fail" | ""; manual?: boolean };

/** Putusan akhir satu baris: otomatis bila bisa; bila "periksa" memakai pilihan teknisi (kosong = belum diputuskan). */
export function putuskanBaris(b: { ukur: string; kriteria: string; pilihan?: string }): Pick<BarisUkur, "hasil" | "manual"> {
  const p = nilaiUkur(b.ukur, b.kriteria);
  if (p == null) return { hasil: "" };
  if (p === "periksa") return { hasil: b.pilihan === "pass" || b.pilihan === "fail" ? b.pilihan : "", manual: true };
  return { hasil: p === "lolos" ? "pass" : "fail" };
}

/** Kesimpulan sistem dari seluruh temuan inspeksi. */
export function kesimpulanInspeksi(d: { keberadaan: string; masalahAlat: boolean; unjukKerja: string; keselamatan: string; ukur: Pick<BarisUkur, "hasil">[] }): { laik: boolean | null; sebab: string[] } {
  if (d.keberadaan === "Tidak ada") return { laik: null, sebab: ["Alat tidak ditemukan"] };
  const sebab: string[] = [];
  const gagal = d.ukur.filter((u) => u.hasil === "fail").length;
  if (gagal) sebab.push(`${gagal} hasil ukur di luar batas`);
  if (d.keselamatan === "Tidak lolos") sebab.push("Uji keamanan listrik tidak lolos");
  if (d.unjukKerja === "Tidak sesuai") sebab.push("Uji unjuk kerja tidak sesuai");
  if (d.masalahAlat) sebab.push("Alat bermasalah");
  return { laik: sebab.length === 0, sebab };
}
