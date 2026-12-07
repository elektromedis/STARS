/**
 * Tahap 2 — isian "Tambah alat" ASPAK (POST /nualatrs/add) dari data alat STARS. Murni (tanpa DB/jaringan) supaya mudah diuji.
 * Bentuk isian meniru form ASPAK (newindex.js F.constructDataSave): tiap field dikirim sebagai StoFileModel[x] dan AspakRsAlatModel[x],
 * ditambah StoFileModel[id_owner]=idRs dan StoFileModel[ruangan]=default. Diuji langsung di ASPAK 2026-12-07 (tahap 1).
 */
import { kunciSeri } from "@/lib/alat-ganda";

export const PENDANAAN_ASPAK: Record<number, string> = { 0: "APBN", 1: "APBD", 2: "Hibah/Pemberian", 3: "KSO/Pinjam", 4: "BLU/BLUD", 5: "JKN", 6: "DAK", 8: "Swasta/Swadana" };
export const KONDISI_ASPAK: Record<number, string> = { 1: "Baik", 0: "Rusak", 2: "Tidak Beroperasi" };
export const PRODUK_ASPAK: Record<number, string> = { 1: "Dalam Negeri", 2: "Luar Negeri" };
export const DAYA_ASPAK: Record<number, string> = { 0: "AC (PLN/Genset)", 1: "DC (Batere)", 2: "Tanpa listrik" };

/** Sumber dana STARS (teks bebas Trilux) → kode pendanaan ASPAK. null = belum bisa dipetakan (kosong, "-", "BUILT IN ALAT", …). */
export function kodePendanaan(v?: string | null): number | null {
  const t = (v ?? "").toUpperCase().trim();
  if (!t || t === "-" || /BUILT/.test(t)) return null;
  if (/\bDAK\b/.test(t)) return 6;
  if (/APBN/.test(t)) return 0;
  if (/APBD/.test(t)) return 1;
  if (/HIBAH|PEMBERIAN/.test(t)) return 2;
  if (/KSO|PINJAM/.test(t)) return 3;
  if (/SWASTA/.test(t)) return 8;
  if (/\bBLUD?\b|SWADANA/.test(t)) return 4;
  if (/\bJKN\b/.test(t)) return 5;
  return null;
}

/** Kondisi STARS → "berfungsi" ASPAK. Rusak Ringan/Berat → Rusak; status "Tidak beroperasi" → Tidak Beroperasi; Afkir → null (jangan dikirim). */
export function kodeKondisi(kondisi?: string | null, statusOperasi?: string | null): number | null {
  if (/afkir/i.test(kondisi ?? "")) return null;
  if (/tidak/i.test(statusOperasi ?? "")) return 2;
  if (/rusak/i.test(kondisi ?? "")) return 0;
  return 1;
}

export type IsianAspak = {
  idRs: string; idKategori: number; idRuangan: number; idAlat: number; kfa: string;
  noSeri: string; merk: string; tipe: string; berfungsi: number; vendor: string; produk: number;
  tahun: number; pendanaan: number; harga: number; keterangan: string; daya: number;
};

/** Field AspakRsAlatModel yang dikirim (urutan = urutan form ASPAK). */
export function fieldIsian(d: IsianAspak): [string, string][] {
  return [
    ["nama_alat", ""], ["id_file", ""], ["id_rs", d.idRs], ["id_alat", String(d.idAlat)], ["id_kategori", String(d.idKategori)], ["id_alat_rs", ""],
    ["file_name", ""], ["id_ruangan", String(d.idRuangan)], ["lokasi", ""], ["no_seri", d.noSeri], ["merk_tipe", ""], ["merk", d.merk], ["tipe", d.tipe],
    ["file_type", "0"], ["file_title", ""], ["file_ext", ""], ["file_size", ""], ["id_folder", ""], ["id_host", ""], ["kfa_code", d.kfa || "0"],
    ["berfungsi", String(d.berfungsi)], ["thn_operasional", ""], ["vendor", d.vendor], ["id_pj", "0"], ["akl_akd", ""], ["produk", String(d.produk)],
    ["thn_pengadaan", String(d.tahun)], ["pendanaan", String(d.pendanaan)], ["harga", String(Math.round(d.harga))], ["keterangan", d.keterangan],
    ["power_jenis", String(d.daya)], ["power_daya", ""], ["power_upsconect", ""], ["info_tkdn", ""], ["kelas_resiko", ""], ["umur_teknis", ""],
    ["jml_kalibrasi", ""], ["jml_perbaikan", ""], ["jml_pemeliharaan", ""], ["last_kalibrasi", ""], ["last_perbaikan", ""], ["last_pemeliharaan", ""],
  ];
}

export function bentukIsian(d: IsianAspak): URLSearchParams {
  const b = new URLSearchParams();
  for (const [k, v] of fieldIsian(d)) { b.append(`StoFileModel[${k}]`, v); b.append(`AspakRsAlatModel[${k}]`, v); }
  b.append("StoFileModel[id_owner]", d.idRs);
  b.append("StoFileModel[ruangan]", "default");
  return b;
}

export type AlatKirim = {
  id: number; kode: string; nama: string; merek: string | null; model: string | null; nomorSeri: string | null;
  tahunPerolehan: number | null; hargaPerolehan: number | null; kondisi: string; statusOperasi: string | null;
  pendanaan: string | null; distributor: string | null; aktif: boolean; kodeAspak: string | null;
};
export type KonteksKirim = {
  ruang?: { idKategori: number; aktif: boolean } | null;
  jenis?: { idAlat: number } | null;
  snGandaStars?: boolean; snDiAspak?: boolean; sudahTerkirim?: boolean;
  produk?: number | null; daya?: number | null;
  tahunIni?: number;
};

/** Daftar masalah yang membuat alat belum boleh dikirim ke ASPAK. Kosong = siap. */
export function periksaAlat(a: AlatKirim, k: KonteksKirim): string[] {
  const m: string[] = [];
  const th = k.tahunIni ?? new Date().getFullYear();
  if (!a.aktif) m.push("alat nonaktif");
  if (k.sudahTerkirim) m.push("sudah dikirim ke ASPAK (menunggu baca ulang)");
  if (!k.ruang) m.push("ruangan STARS belum dipadankan ke ruang ASPAK");
  else if (!k.ruang.aktif) m.push("ruang ASPAK itu belum diaktifkan di ASPAK");
  if (!a.kodeAspak) m.push("kode ASPAK STARS kosong");
  else if (!k.jenis) m.push(`jenis alat ASPAK untuk kode ${a.kodeAspak} belum ditetapkan`);
  if (!kunciSeri(a.nomorSeri)) m.push("nomor seri kosong/terlalu pendek");
  else if (/^BMHP/i.test(a.nomorSeri ?? "")) m.push("nomor seri BMHP");
  if (k.snGandaStars) m.push("nomor seri ganda di STARS");
  if (k.snDiAspak) m.push("nomor seri sudah ada di ASPAK");
  if (!a.merek?.trim()) m.push("merek kosong");
  if (!a.model?.trim()) m.push("tipe/model kosong");
  if (!a.tahunPerolehan || a.tahunPerolehan < 1950 || a.tahunPerolehan > th + 1) m.push("tahun perolehan kosong/tidak wajar");
  if (a.hargaPerolehan == null || a.hargaPerolehan < 1000) m.push("harga perolehan belum valid (< Rp1.000)");
  if (kodePendanaan(a.pendanaan) == null) m.push(`sumber dana "${a.pendanaan?.trim() || "kosong"}" belum bisa dipetakan`);
  if (kodeKondisi(a.kondisi, a.statusOperasi) == null) m.push("alat afkir");
  if (k.produk === undefined || k.daya === undefined) return m; // pemeriksaan pilihan pengguna hanya saat pratinjau/kirim
  if (k.produk == null || !PRODUK_ASPAK[k.produk]) m.push("pilih produk dalam/luar negeri");
  if (k.daya == null || !DAYA_ASPAK[k.daya]) m.push("pilih sumber daya listrik");
  return m;
}

/** Isian lengkap untuk satu alat yang sudah lolos periksaAlat. */
export function isianDariAlat(a: AlatKirim, p: { idRs: string; idKategori: number; idRuangan: number; idAlat: number; kfa: string | null; produk: number; daya: number }): IsianAspak {
  return {
    idRs: p.idRs, idKategori: p.idKategori, idRuangan: p.idRuangan, idAlat: p.idAlat, kfa: p.kfa || "0",
    noSeri: a.nomorSeri!.trim(), merk: a.merek!.trim(), tipe: a.model!.trim(),
    berfungsi: kodeKondisi(a.kondisi, a.statusOperasi)!, vendor: (a.distributor && !/^tidak diketahui$/i.test(a.distributor.trim()) ? a.distributor.trim() : ""),
    produk: p.produk, tahun: a.tahunPerolehan!, pendanaan: kodePendanaan(a.pendanaan)!, harga: a.hargaPerolehan!,
    keterangan: `STARS ${a.kode}`.slice(0, 200), daya: p.daya,
  };
}
