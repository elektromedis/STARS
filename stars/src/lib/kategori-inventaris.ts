/** Kategorisasi inventaris (CMS Pemeliharaan → Inventarisasi). Alat kesehatan dipisahkan dari Sparepart & BHP-BMHP (tabel stok). */
export const KATEGORI_ALAT = ["Alat Elektromedik Non Radiasi", "Alat Elektromedik Radiasi", "In Vitro Diagnostic (Alat Lab)", "Alat Non Elektromedik"] as const;
export const KATEGORI_STOK = ["Sparepart", "BHP-BMHP"] as const;
export const KATEGORI_INVENTARIS = [...KATEGORI_ALAT, ...KATEGORI_STOK] as const;
export type KategoriAlat = (typeof KATEGORI_ALAT)[number];

/** Dua kategori yang menjadi target pemeliharaan elektromedis (lingkup bawaan STARS/EMAS). */
export const KATEGORI_ELEKTROMEDIK: string[] = ["Alat Elektromedik Non Radiasi", "Alat Elektromedik Radiasi"];
export const adalahElektromedik = (k: string | null | undefined) => !!k && KATEGORI_ELEKTROMEDIK.includes(k);

// Pesawat pemancar radiasi pengion. Penampil film, printer film & probe USG bukan pemancar radiasi.
const RADIASI = /x[\s-]?ray|sinar[\s-]?x|rontgen|r[oö]ntgen|radiograf|fluoro|c[\s-]?arm|ct[\s-]?scan|\bct\b|mammo|panoram|cephalo|cath\s*lab|angiograf|linac|bone\s*densit|dexa|\bspect|pet[\s-]?ct|brakhi|radioterapi|\(dr\)|\bcr\b/i;
// Alat elektromedik yang namanya memuat kata "set" dsb.
const PASTI_ELEKTRO = /video\s*laring/i;
const BUKAN_RADIASI = /film\s*viewer|printer|probe/i;

// Alat laboratorium / diagnostik in vitro: kategori sendiri, bukan target elektromedik (koreksi Aly, 20 Des 2026).
const IVD = /analy[sz]er|analizer|coagulation|koagulasi|hematolog|hba1c|blood\s*gas|gas\s*darah|electrolyte|elektrolit|billimeter|bilirubinometer|centrifuge|sentrifus|microscope|mikroskop|tuberculosis|biosafety|blood\s*bank|roller\s*mixer|^shaker$|glucose\s*meter|glukometer|ph\s*meter|mikropipet|^freezer$|^refrigerator$|laminar/i;
const BUKAN_IVD = /safety\s*analy/i; // alat uji bengkel, bukan alat lab

// Alat bukan target: instrumen, furnitur, gas medis, aksesori/BHP, alat ukur lingkungan, alat uji bengkel.
const NON_ELEKTRO = /tiang\s*infus|standar\s*(infus|waskom)|trolley|troley|trolly|stretcher|brankar|kursi\s*roda|meja|lemari|bed-side\s*cabinet|bed\s*screen|velbed|box\/tt|tempat\s*tidur|bed\s*patient$|gynecological\s*bed\/|stetoskop|\bset\b|bak\s*instrumen|nierbeken|\bkom\b|pinset|forcep|klem|gunting|retractor|curette|spatel|speculum|tenakulum|bein\s*lurus|bengkok|needle\s*holder|scalpel|kaca\s*mulut|nampan|pispot|urinal|badpan|flowmeter|regulator\s*oksigen|tabung\s*oksigen|central\s*oxygen|resusitator|reflex\s*hammer|pen\s*light|thermohygro|termometer\s*kulkas|thermometer\s*kulkas|themometer\s*tusuk|kulkas|rumah\s*tangga|cool\s*box|hepa\s*filter|scrub\s*up|lux\s*meter|sound\s*level|safety\s*analy[sz]er|mikropipet|gym\s*ball|footstep|easy\s*move|\bked\b|\blsb\b|straping|neck\s*collar|head\s*immobilizer|tas\s*emergency|iud\s*kit|mortu+ary|examination\s*stool|\bmms\b|^led$|bubble\s*cpap.*(babyflow|headgear|caps|mask|prong|circuit)|apex\s*locator|^bi-?pap$|dental\s*chair|endo\s*motor|^humidifier$|oksigen\s*konsentrator|air\s*compressor|probe\s*linear|aneroid|anaeroid|switchsimplex/i;

// Elektronik sederhana / genggam: secara teknis elektromedik, tetapi di RSUD Cipayung tidak masuk target alat
// elektromedik (dipegang ruangan). Bisa diubah satu per satu di form alat bila memang masuk target.
const SEDERHANA = /termometer|thermometer|examination\s*(light|lamp)|lampu\s*periksa|hanging\s*lamp|timbangan|otoscope|laringoskop|film\s*viewer|bed\s*patient\s*electric|gynecological\s*bed,?\s*electric/i;

/** Tebakan kategori dari nama/jenis alat (tombol "Kategorikan otomatis" & skrip terapkan-kategori). */
export function tebakKategoriAlat(nama: string, jenis?: string | null): KategoriAlat {
  const n = (nama ?? "").trim();
  if (RADIASI.test(n) && !BUKAN_RADIASI.test(n)) return "Alat Elektromedik Radiasi";
  if (PASTI_ELEKTRO.test(n)) return "Alat Elektromedik Non Radiasi";
  if (IVD.test(n) && !BUKAN_IVD.test(n)) return "In Vitro Diagnostic (Alat Lab)";
  if (jenis === "Non Medik" || NON_ELEKTRO.test(n) || SEDERHANA.test(n)) return "Alat Non Elektromedik";
  return "Alat Elektromedik Non Radiasi";
}

/** Alasan singkat tebakan (untuk daftar usulan yang diperiksa petugas). */
export function alasanKategoriAlat(nama: string, jenis?: string | null): string {
  const n = (nama ?? "").trim();
  if (RADIASI.test(n) && !BUKAN_RADIASI.test(n)) return "pesawat sinar-X / radiologi";
  if (PASTI_ELEKTRO.test(n)) return "alat elektromedik (bertenaga listrik, perlu pemeliharaan/kalibrasi)";
  if (IVD.test(n) && !BUKAN_IVD.test(n)) return "alat laboratorium / diagnostik in vitro";
  if (jenis === "Non Medik" || NON_ELEKTRO.test(n)) return "alat non-listrik, instrumen, furnitur, gas medis, atau aksesori";
  if (SEDERHANA.test(n)) return "elektronik sederhana / genggam, bisa diubah ke elektromedik bila masuk target";
  return "alat elektromedik (bertenaga listrik, perlu pemeliharaan/kalibrasi)";
}
