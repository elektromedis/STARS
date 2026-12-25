/** ALLIES: mengenali maksud pertanyaan rutin dengan aturan (0 token). Murni, tanpa basis data. null = serahkan ke AI / mesin lama. */
import type { KodeDraf } from "./allies-draf-jenis";

export type FungsiBaca = "ringkasan" | "cari_alat" | "detail_alat" | "jadwal" | "laporan" | "kalibrasi" | "nilai_em" | "stok" | "tugas_saya";
/** Bahan mentah draf; dilengkapi & diperiksa di allies-draf.ts. */
export type BahanDraf = { alat?: string; nomor?: string; keluhan?: string; prioritas?: string; jenis?: string; alasan?: string; tujuan?: string; keterangan?: string; nama_alat?: string; jumlah?: string; uraian?: string; isi?: string };
export type Niat =
  | { jenis: "baca"; fungsi: FungsiBaca; input: Record<string, string> }
  | { jenis: "draf"; aksi: KodeDraf; bahan: BahanDraf }
  | { jenis: "tolak"; isi: string };

const rapi = (s: string) => s.replace(/\s+/g, " ").trim();
const NOMOR = (p: string) => new RegExp(`\\b${p}-\\d{4}-\\d{3,6}\\b`, "i");
const TANYA = /\b(cara|bagaimana|gimana|apa itu|apakah|mengapa|kenapa|syarat|prosedur|alur|aturan|siapa)\b/;

/** Kata yang tampak seperti kode inventaris: ada angka, panjang ≥ 3, bukan nomor WR/WO. */
export function calonKode(t: string): string[] {
  return [...new Set((t.match(/[a-z0-9][a-z0-9./_-]{2,}/gi) ?? []).map((x) => x.replace(/[./_-]+$/, "")).filter((x) => /\d/.test(x) && x.length >= 3 && !/^(wr|wo|pa|hps)-\d{4}-/i.test(x)))];
}
export function bacaPrioritas(t: string) {
  return /\bdarurat|gawat|segera sekali\b/.test(t) ? "Darurat" : /\b(tinggi|mendesak|urgent|segera)\b/.test(t) ? "Tinggi" : /\brendah\b/.test(t) ? "Rendah" : "Normal";
}
const GEJALA = /\b(rusak|mati|error|eror|tidak|tdk|gak|nggak|ga|bocor|macet|pecah|patah|bunyi|berbunyi|alarm|retak|hilang|lepas|panas|berasap|korslet|konslet|lemah|kabel|layar|low|gagal|karena|dengan keluhan|keluhan)\b/i;

/** "infus pump ICU layar mati" → alat "infus pump ICU", keluhan "layar mati". Tanda baca lebih dulu, lalu kata gejala. */
export function pisahKeluhan(t: string): { alat: string; keluhan: string } {
  const m = t.match(/^(.*?)\s*[:;,]\s*(.+)$/) ?? null;
  if (m && rapi(m[1])) {
    const g = GEJALA.exec(m[1]);
    return g && g.index > 2 ? { alat: rapi(m[1].slice(0, g.index)), keluhan: rapi(t.slice(g.index)) } : { alat: rapi(m[1]), keluhan: rapi(m[2]) };
  }
  const g = GEJALA.exec(t);
  return g && g.index > 2 ? { alat: rapi(t.slice(0, g.index)), keluhan: rapi(t.slice(g.index)) } : { alat: rapi(t), keluhan: "" };
}

export function kenaliNiat(pesan: string): Niat | null {
  const asli = rapi(pesan).slice(0, 500), t = asli.toLowerCase();
  if (!t) return null;
  const tanya = TANYA.test(t);
  const wr = asli.match(NOMOR("WR"))?.[0].toUpperCase();

  // ---- yang tidak pernah dilakukan asisten
  if (!tanya && /^(tolong |mohon |coba )?(validasi|sahkan|setujui|tolak)(kan)?\b/.test(t)) return { jenis: "tolak", isi: "Validasi dan persetujuan harus dilakukan sendiri oleh petugas yang berwenang. Saya hanya bisa menunjukkan datanya." };
  if (!tanya && /^(tolong |mohon |coba )?(hapus|hilangkan|delete)(kan)?\b/.test(t)) return { jenis: "tolak", isi: "Saya tidak bisa menghapus data. Untuk alat yang sudah tidak layak, saya bisa menyiapkan usulan: ketik \"usulkan penghapusan\" lalu kode alatnya." };

  // ---- draf aksi
  if (!tanya) {
    if (wr && /\b(pesan|balas|kabari|tulis)\b/.test(t)) return { jenis: "draf", aksi: "pesan", bahan: { nomor: wr, isi: rapi(asli.slice(asli.toUpperCase().indexOf(wr) + wr.length).replace(/^\s*[:,-]?\s*(bahwa\s+)?/i, "")) } };
    if (wr && /\b(terima|tangani|proses|kerjakan|ambil)\b/.test(t)) return { jenis: "draf", aksi: "terima", bahan: { nomor: wr, prioritas: /\b(darurat|gawat|tinggi|mendesak|urgent|segera|rendah|normal)\b/.test(t) ? bacaPrioritas(t) : "" } };
    let m = asli.match(/^(?:tolong |mohon |coba |saya mau |saya ingin )?(?:usul(?:kan)?|ajukan|buat(?:kan)?)\s+(?:usulan\s+)?(?:peng)?hapus(?:an)?\s*(?:alat\s+)?(.*)$/i);
    if (m) { const p = pisahKeluhan(m[1]); return { jenis: "draf", aksi: "penghapusan", bahan: { alat: p.alat, keterangan: p.keluhan } }; }
    if (/^(tolong |mohon |coba |saya mau |saya ingin )?(lapor|melapor|buat(kan)? laporan)( kerusakan| rusak)?( alat)?$/.test(t)) return { jenis: "draf", aksi: "lapor", bahan: { prioritas: "Normal" } };
    m = asli.match(/^(?:tolong |mohon |coba |saya mau |saya ingin )?(?:lapor(?:kan)?|melapor|(?:buat(?:kan)?|kirim(?:kan)?)\s+laporan)(?:\s+kerusakan|\s+rusak)?(?:\s+alat|\s+untuk|\s*:)?\s+(.+)$/i);
    if (m) { const p = pisahKeluhan(m[1]); return { jenis: "draf", aksi: "lapor", bahan: { ...p, prioritas: bacaPrioritas(t) } }; }
    m = asli.match(/^(?:tolong |mohon |coba )?(?:(?:buat(?:kan)?|mulai|lakukan)\s+)?inspeksi\s+(?:untuk\s+|alat\s+)?(.+)$/i);
    if (m && calonKode(m[1]).length) return { jenis: "draf", aksi: "inspeksi", bahan: { alat: rapi(m[1]) } };
    m = asli.match(/^(?:tolong |mohon |coba )?(?:buat(?:kan)?\s+(?:perintah kerja|wo|pm)|kerjakan(?:\s+jadwal|\s+pemeliharaan)?)\s+(?:untuk\s+|alat\s+|dari jadwal\s+)?(.+)$/i);
    if (m) return { jenis: "draf", aksi: "jadwal", bahan: { alat: rapi(m[1]), jenis: /\binspeksi\b/.test(t) ? "Inspeksi" : /\b(pm|pemeliharaan|preventif)\b/.test(t) ? "Preventif" : "" } };
    m = asli.match(/^(?:tolong |mohon |saya |kami |unit kami )*(?:minta|butuh|perlu|ajukan permintaan|buat(?:kan)? permintaan)\s+(?:alat\s+)?(?:(\d{1,3})\s*(?:unit|buah|pcs|bh)?\s+)?(.+)$/i);
    if (m && (m[1] || /permintaan/.test(t))) {
      const p = m[2].match(/^(.*?)(?:\s*[,:;]\s*|\s+(?=(?:untuk|karena)\b))(.+)$/i);
      return { jenis: "draf", aksi: "permintaan", bahan: { jumlah: m[1] ?? "1", nama_alat: rapi((p?.[1] ?? m[2]).replace(/^(unit|buah)\s+/i, "")), uraian: rapi(p?.[2] ?? "") } };
    }
  }

  // ---- baca data
  if (tanya && !/\b(bagaimana (status|kondisi)|apakah (ada|sudah))\b/.test(t)) return null;
  const kode = calonKode(asli)[0];
  if (/\b(tugas|pekerjaan|perintah kerja) (saya|ku)\b|\btugasku\b/.test(t)) return { jenis: "baca", fungsi: "tugas_saya", input: {} };
  if (wr) return { jenis: "baca", fungsi: "laporan", input: { kata: wr } };
  if (kode && /\d/.test(kode) && !/^\d{1,3}$/.test(kode)) return { jenis: "baca", fungsi: "detail_alat", input: { kode: asli } };
  if (/\b(jadwal|terencana|preventif)\b/.test(t)) return { jenis: "baca", fungsi: "jadwal", input: { hari: /\bhari ini\b/.test(t) ? "1" : /\bbesok\b/.test(t) ? "2" : /\bminggu\b/.test(t) ? "7" : /\b(terlambat|lewat|jatuh tempo)\b/.test(t) ? "0" : "30" } };
  if (/\b(laporan|keluhan)\b|\blapor(an)? (masuk|baru|terbuka)\b/.test(t) && !/\b(bulanan|tahunan|indikator|insiden)\b/.test(t)) return { jenis: "baca", fungsi: "laporan", input: { kata: "" } };
  if (/\b(suku cadang|sparepart|stok|bhp|bmhp)\b/.test(t)) return { jenis: "baca", fungsi: "stok", input: { kata: /\b(habis|menipis|kurang|minimum)\b/.test(t) ? "" : rapi(t.replace(/\b(cek|lihat|stok|suku cadang|sparepart|bhp|bmhp|ada|berapa|yang|untuk|sisa|daftar|tampilkan)\b/g, " ").replace(/[?.!]/g, "")), menipis: /\b(habis|menipis|kurang|minimum)\b/.test(t) ? "ya" : "" } };
  if (/\b(nilai em|em number|skor em|belum (di)?validasi|belum tervalidasi)\b/.test(t)) return { jenis: "baca", fungsi: "nilai_em", input: { saring: /validasi/.test(t) ? "belum_validasi" : "tertinggi" } };
  if (/\bkalibrasi\b/.test(t)) return { jenis: "baca", fungsi: "kalibrasi", input: {} };
  if (/^(ringkas(an|kan)?|prioritas|apa (saja )?(yang )?(perlu|harus)|ada apa|status) ?.*\b(hari ini|sekarang|emas|minggu ini|alat|saya)?\b/.test(t) && !/\bstatus alat\b/.test(t)) return { jenis: "baca", fungsi: "ringkasan", input: {} };
  const c = t.match(/^(?:tolong |coba )?(?:cari(?:kan)?|temukan|di ?mana|cek|status)\s+(?:alat\s+)?(.{3,})$/);
  if (c) return { jenis: "baca", fungsi: "cari_alat", input: { kata: rapi(c[1].replace(/[?.!]+$/, "")) } };
  return null;
}
