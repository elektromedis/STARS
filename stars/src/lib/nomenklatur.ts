/**
 * Nomenklatur & data master (menu RCD › NOMENKLATUR).
 * Impor dari Excel "Inventaris - Alat Kesehatan RSUD Cipayung":
 *  - sheet DATA VALIDASI  → daftar acuan per kolom: klasifikasi menurut regulasi (Permenkes 4/2014, Kepmenkes 118/2014,
 *    Pergub DKI 27/2019 + nilai aset, Inkadiskes 24/2020, RSUD Cipayung 2024/2025, IKATEMI), pelayanan ASPAK, dan data master
 *    (bahan, satuan, merek, tipe, kondisi, sumber perolehan, distributor, lantai, teknisi, …). Kolom UNIT KERJA & RUANGAN →
 *    tabel UnitKerja & Ruangan STARS (hanya menambah; tidak mengubah/menghapus yang ada).
 *  - sheet NOMENKLATUR ALKES → nomenklatur alat kesehatan Kemenkes (kode alat ASPAK), juga mengisi tabel AspakKode.
 * Istilah: "Lokasi" = RUANGAN, "Pelayanan" = UNIT KERJA.
 */
import * as XLSX from "xlsx";

export const KATEGORI_NOMENKLATUR = [
  { k: "ASPAK", l: "ASPAK", ket: "Nomenklatur alat kesehatan Kemenkes (kode alat ASPAK) dan pelayanan/ruangan ASPAK" },
  { k: "PERMENKES", l: "PERMENKES", ket: "Permenkes 4/2014 — klasifikasi alat kesehatan" },
  { k: "KEPMENKES", l: "KEPMENKES", ket: "Kepmenkes 118/2014 — kompendium alat kesehatan" },
  { k: "PERGUB", l: "PERGUB", ket: "Pergub DKI 27/2019 — golongan aset & batas nilai kapitalisasi" },
  { k: "INKADISKES", l: "INKADISKES", ket: "Instruksi Kadinkes DKI 24/2020 — klasifikasi alat kesehatan" },
  { k: "IKATEMI", l: "IKATEMI", ket: "SK Ketum IKATEMI 1/2018 — fungsi & tingkat teknologi alat elektromedik" },
  { k: "RSUD", l: "RSUD CIPAYUNG", ket: "Kategori inventaris RSUD Cipayung 2024 & 2025" },
  { k: "MASTER", l: "DATA MASTER", ket: "Bahan, satuan, merek, tipe, kondisi, sumber perolehan, distributor, negara, lantai, teknisi" },
] as const;
export type KategoriNomenklatur = (typeof KATEGORI_NOMENKLATUR)[number]["k"];

export type BarisNomenklatur = {
  kategori: KategoriNomenklatur; sumber: string; kelompok: string; nama: string;
  kode?: string | null; induk?: string | null; subInduk?: string | null; sinonim?: string | null; nilai?: string | null; urut: number;
};

export type HasilBacaNomenklatur = { baris: BarisNomenklatur[]; unitKerja: string[]; ruangan: string[]; sheet: string[]; catatan: string[] };

const rapi = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const normKepala = (v: unknown) => rapi(v).toUpperCase().replace(/[.]/g, " ").replace(/\s+/g, " ").trim();
/** Nilai daftar yang wajar: satu baris, tidak terlalu panjang, bukan "NA". */
const layak = (mentah: unknown) => {
  const t = String(mentah ?? "").trim(), s = rapi(t); // periksa sel MENTAH: rapi() sudah membuang baris baru
  return !!s && s.length <= 120 && !/[\r\n]/.test(t) && !/^(NA|N\/A|-)$/i.test(s);
};

export const kunciNomenklatur = (b: Pick<BarisNomenklatur, "kategori" | "kelompok" | "kode" | "induk" | "subInduk" | "nama">) =>
  [b.kategori, b.kelompok, b.kode ?? "", b.induk ?? "", b.subInduk ?? "", b.nama].map((x) => rapi(x).toLowerCase()).join("|").slice(0, 500);

type DefKolom = { kategori: KategoriNomenklatur; sumber: string; kelompok: string; nilaiDari?: string; kodeDari?: string; namaDari?: string };
/** Kolom DATA VALIDASI → kategori. Kunci = kepala kolom ternormalisasi (huruf besar, spasi tunggal). */
const KOLOM: Record<string, DefKolom> = {
  "PERMENKES 4 2014": { kategori: "PERMENKES", sumber: "Permenkes 4/2014", kelompok: "Klasifikasi alat kesehatan" },
  "KEPMENKES 118 2014": { kategori: "KEPMENKES", sumber: "Kepmenkes 118/2014", kelompok: "Klasifikasi alat kesehatan" },
  "PERGUB DKI 27 2019": { kategori: "PERGUB", sumber: "Pergub DKI 27/2019", kelompok: "Golongan aset", nilaiDari: "NILAI ASET PERGUB DKI 27 2019" },
  "INKADISKES 24 2020": { kategori: "INKADISKES", sumber: "Inkadiskes 24/2020", kelompok: "Klasifikasi alat kesehatan" },
  "RSUD CIPAYUNG 2024": { kategori: "RSUD", sumber: "RSUD Cipayung 2024", kelompok: "Kategori inventaris 2024" },
  "RSUD CIPAYUNG 2025": { kategori: "RSUD", sumber: "RSUD Cipayung 2025", kelompok: "Kategori inventaris 2025" },
  "SK KETUM IKATEMI 1 2018 FUNGSI": { kategori: "IKATEMI", sumber: "SK Ketum IKATEMI 1/2018", kelompok: "Fungsi" },
  "SK KETUM IKATEMI 1 2018 TEKNOLOGI": { kategori: "IKATEMI", sumber: "SK Ketum IKATEMI 1/2018", kelompok: "Tingkat teknologi" },
  "FUNGSI": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Fungsi (nilai EM)" },
  "RISIKO": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Risiko (nilai EM)" },
  "PEMELIHARAAN": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Pemeliharaan (nilai EM)" },
  "INSIDEN": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Insiden (nilai EM)" },
  "BAHAN": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Bahan", kodeDari: "KODE BAHAN" },
  "SATUAN": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Satuan", nilaiDari: "KETERANGAN SATUAN" },
  "STATUS TANAH": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Status tanah" },
  "NEGARA PABRIK": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Negara pabrik" },
  "MEREK": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Merek" },
  "TIPE": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Tipe" },
  "KONDISI": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Kondisi" },
  "SUMBER PEROLEHAN": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Sumber perolehan" },
  "DISTRIBUTOR": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Distributor" },
  "LANTAI": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Lantai" },
  "TEKNISI": { kategori: "MASTER", sumber: "RSUD Cipayung", kelompok: "Teknisi" },
};
const ASPAK3 = ["KATEGORI PELAYANAN ASPAK", "JENIS PELAYANAN ASPAK", "RUANGAN PELAYANAN ASPAK"];

const keBaris = (ws: XLSX.WorkSheet) => XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "", raw: false, blankrows: false });

/** Cari baris kepala: baris (dari 6 baris pertama) yang memuat paling banyak kepala yang dikenal. */
function barisKepala(rows: unknown[][], kenal: (h: string) => boolean): number {
  let terbaik = -1, skor = 0;
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    const n = (rows[i] ?? []).filter((c) => kenal(normKepala(c))).length;
    if (n > skor) { skor = n; terbaik = i; }
  }
  return skor >= 2 ? terbaik : -1;
}

function bacaDataValidasi(rows: unknown[][], out: HasilBacaNomenklatur) {
  const kenal = (h: string) => h in KOLOM || ASPAK3.includes(h) || h === "UNIT KERJA" || h === "RUANGAN";
  const hi = barisKepala(rows, kenal);
  if (hi < 0) { out.catatan.push("DATA VALIDASI: baris kepala kolom tidak ditemukan."); return; }
  const kepala = (rows[hi] ?? []).map(normKepala);
  const idx = (h: string) => kepala.indexOf(h);
  const isi = rows.slice(hi + 1);
  for (const [h, def] of Object.entries(KOLOM)) {
    const c = idx(h); if (c < 0) continue;
    const cn = def.nilaiDari ? idx(def.nilaiDari) : -1, ck = def.kodeDari ? idx(def.kodeDari) : -1;
    const lihat = new Set<string>();
    isi.forEach((r, i) => {
      const nama = rapi(r[c]);
      if (!layak(r[c]) || lihat.has(nama.toLowerCase())) return;
      lihat.add(nama.toLowerCase());
      let kode: string | null = ck >= 0 ? rapi(r[ck]) || null : null;
      let nm = nama, nilai: string | null = cn >= 0 ? rapi(r[cn]) || null : null;
      if (h === "SATUAN") { kode = nama; nm = nilai || nama; nilai = null; } // SATUAN = kode (IN, MT, …), KETERANGAN = nama
      out.baris.push({ kategori: def.kategori, sumber: def.sumber, kelompok: def.kelompok, nama: nm, kode, nilai, urut: i });
    });
  }
  // ASPAK: kategori › jenis › ruangan pelayanan
  const [ck, cj, cr] = ASPAK3.map(idx);
  if (ck >= 0 && cj >= 0 && cr >= 0) {
    const lihat = new Set<string>();
    isi.forEach((r, i) => {
      const k = layak(r[ck]) ? rapi(r[ck]) : "", j = layak(r[cj]) ? rapi(r[cj]) : "", ru = layak(r[cr]) ? rapi(r[cr]) : "";
      const tambah = (kelompok: string, nama: string, induk: string | null, subInduk: string | null) => {
        const kunci = `${kelompok}|${induk}|${subInduk}|${nama}`.toLowerCase();
        if (!nama || lihat.has(kunci)) return;
        lihat.add(kunci); out.baris.push({ kategori: "ASPAK", sumber: "ASPAK Kemenkes", kelompok, nama, induk, subInduk, urut: i });
      };
      if (k) tambah("Kategori pelayanan", k, null, null);
      if (k && j) tambah("Jenis pelayanan", j, k, null);
      if (j && ru) tambah("Ruangan pelayanan", ru, k || null, j);
    });
  }
  for (const [h, tujuan] of [["UNIT KERJA", out.unitKerja], ["RUANGAN", out.ruangan]] as const) {
    const c = idx(h); if (c < 0) continue;
    for (const r of isi) { const v = rapi(r[c]); if (layak(r[c]) && !tujuan.some((x) => x.toLowerCase() === v.toLowerCase())) tujuan.push(v); }
  }
}

function bacaNomenklaturAlkes(rows: unknown[][], out: HasilBacaNomenklatur) {
  const kenal = (h: string) => ["KODE ALAT", "UNIT PELAYANAN", "SUB UNIT PELAYANAN", "NAMA ALAT KESEHATAN", "SINONIM", "SINOMIN"].includes(h);
  const hi = barisKepala(rows, kenal);
  if (hi < 0) { out.catatan.push("NOMENKLATUR ALKES: baris kepala kolom tidak ditemukan."); return; }
  const kepala = (rows[hi] ?? []).map(normKepala);
  const c = (h: string[]) => kepala.findIndex((x) => h.includes(x));
  const [ck, cu, cs, cn, csi] = [c(["KODE ALAT"]), c(["UNIT PELAYANAN"]), c(["SUB UNIT PELAYANAN"]), c(["NAMA ALAT KESEHATAN"]), c(["SINONIM", "SINOMIN"])];
  if (cn < 0) { out.catatan.push("NOMENKLATUR ALKES: kolom Nama Alat Kesehatan tidak ada."); return; }
  const lihat = new Set<string>();
  rows.slice(hi + 1).forEach((r, i) => {
    const nama = rapi(r[cn]); if (!nama) return;
    const kode = ck >= 0 ? rapi(r[ck]).replace(/\s+/g, "") || null : null;
    const kunci = `${kode}|${nama}`.toLowerCase(); if (lihat.has(kunci)) return; lihat.add(kunci);
    out.baris.push({
      kategori: "ASPAK", sumber: "Nomenklatur Alat Kesehatan Kemenkes", kelompok: "Nomenklatur alat kesehatan", nama: nama.slice(0, 500), kode,
      induk: cu >= 0 ? rapi(r[cu]) || null : null, subInduk: cs >= 0 ? rapi(r[cs]) || null : null, sinonim: csi >= 0 ? rapi(r[csi]) || null : null, urut: i,
    });
  });
}

/** Baca workbook: sheet bernama "DATA VALIDASI" dan/atau "NOMENKLATUR ALKES" (nama sheet tidak peka huruf besar). */
export function bacaWorkbookNomenklatur(buf: Buffer | ArrayBuffer): HasilBacaNomenklatur {
  const wb = XLSX.read(buf, { type: buf instanceof ArrayBuffer ? "array" : "buffer", cellDates: false });
  const out: HasilBacaNomenklatur = { baris: [], unitKerja: [], ruangan: [], sheet: [], catatan: [] };
  for (const nama of wb.SheetNames) {
    const n = nama.trim().toUpperCase();
    if (n === "DATA VALIDASI") { out.sheet.push(nama); bacaDataValidasi(keBaris(wb.Sheets[nama]), out); }
    else if (n.startsWith("NOMENKLATUR")) { out.sheet.push(nama); bacaNomenklaturAlkes(keBaris(wb.Sheets[nama]), out); }
  }
  if (!out.sheet.length) out.catatan.push('Sheet "DATA VALIDASI" atau "NOMENKLATUR ALKES" tidak ditemukan di berkas.');
  return out;
}

/** Awalan nama ruangan yang tidak sama dengan nama unit kerjanya (mis. "BEDAH … LT 2" milik unit OK). */
export const ALIAS_RUANGAN: [RegExp, string][] = [
  [/^BEDAH\b/i, "OK"], [/^WORKSHOP ELEKTROMEDIK\b/i, "ELEKTROMEDIK"], [/^(REKAM MEDIK|LOKET PENDAFTARAN)\b/i, "RM"],
  [/^LOGISTIK GUDANG\b/i, "GUDANG LOGISTIK"], [/^MANAJEMEN GUDANG PERSIAPAN PEMUSNAHAN\b/i, "GUDANG PERSIAPAN PEMUSNAHAN"],
  [/^MANAJEMEN SERVER\b/i, "IT"], [/^LAKTASI\b/i, "PERINA"], [/^FARMASI GUDANG\b/i, "GUDANG FARMASI"],
  [/^POLI (?!GIGI\b|OBGYN\b)/i, "RAJAL"], // poli tanpa unit sendiri (anak, TB, MCU, …) milik Rawat Jalan
];

/** Tentukan unit kerja sebuah ruangan dari namanya: alias → awalan nama unit terpanjang → null (tinjau manual). */
export function unitUntukRuangan(ruangan: string, unit: string[]): string | null {
  const r = rapi(ruangan).toUpperCase();
  for (const [re, u] of ALIAS_RUANGAN) if (re.test(r) && unit.some((x) => x.toUpperCase() === u)) return unit.find((x) => x.toUpperCase() === u)!;
  const cocok = unit.filter((u) => { const U = u.toUpperCase(); return r === U || r.startsWith(`${U} `); }).sort((a, b) => b.length - a.length);
  return cocok[0] ?? null;
}
