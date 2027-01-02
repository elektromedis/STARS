/**
 * ALLIES: fungsi baca data EMAS/STARS untuk asisten. Selalu dibatasi hak akses pengguna (menu, tingkat, unit).
 * Nama pelapor, kontak, dan isi keluhan tidak pernah ikut di hasil; petugas membukanya lewat tautan.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { LAPORAN_BATAL } from "./perintah-batal";
import { whereLingkup } from "./lingkup-alat";
import { statusKalibrasi } from "./kalibrasi";
import { fmtTgl, labelKegiatan } from "./imms";
import { calonKode, type FungsiBaca } from "./allies-niat";
import type { AksesAllies, KelompokData } from "./allies-akses";

export type Baris = { teks: string; sub?: string; href?: string; nada?: "bahaya" | "awas" | "baik" };
export type HasilBaca = { judul: string; total: number; baris: Baris[]; tolak?: boolean };

const HARI = 86_400_000, MAKS = 10;
const TERBUKA_WR = ["Baru", "Ditinjau", "Diproses"], TERBUKA_WO = ["Terbuka", "Dikerjakan"];
const KELOMPOK: Record<FungsiBaca, KelompokData> = { ringkasan: "alat", cari_alat: "alat", detail_alat: "alat", jadwal: "jadwal", laporan: "laporan", kalibrasi: "kalibrasi", nilai_em: "em", stok: "stok", tugas_saya: "tugas" };
const NAMA: Record<KelompokData, string> = { alat: "data alat", jadwal: "jadwal", laporan: "laporan keluhan", em: "nilai EM", kalibrasi: "kalibrasi", stok: "suku cadang", tugas: "perintah kerja" };
const SELESAI_HARI = (h: number) => new Date(Math.floor((Date.now() + 7 * 3_600_000) / HARI) * HARI - 7 * 3_600_000 + h * HARI); // batas hari WIB
const tautAlat = (kode: string) => `/imms/inventaris/${encodeURIComponent(kode)}`;
const nadaPrio = (p: string): Baris["nada"] => (p === "Darurat" ? "bahaya" : p === "Tinggi" ? "awas" : undefined);

export async function whereAlat(a: Pick<AksesAllies, "unit">): Promise<Prisma.AlatWhereInput> {
  return { ...(await whereLingkup()), aktif: true, ...(a.unit ? { unitKerjaId: a.unit } : {}) };
}
/** Laporan/perintah kerja: ikut lingkup alat; tanpa alat terdaftar tetap tampil. Pengguna ruangan hanya unitnya. */
async function whereLaporan(a: AksesAllies): Promise<Prisma.PermintaanKerjaWhereInput> {
  const lk = await whereLingkup();
  return { AND: [Object.keys(lk).length ? { OR: [{ alatId: null }, { alat: lk }] } : {}, a.unit ? { unitKerjaId: a.unit } : {}] };
}

export type AlatRingkas = { id: number; kode: string; nama: string; merek: string | null; model: string | null; kondisi: string; statusOperasi: string; unitKerja: { nama: string }; ruangan: { nama: string } | null };
const PILIH = { id: true, kode: true, nama: true, merek: true, model: true, kondisi: true, statusOperasi: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } as const;
export const labelAlat = (x: AlatRingkas) => `${x.nama}${x.merek || x.model ? ` ${[x.merek, x.model].filter(Boolean).join(" ")}` : ""}`;
export const subAlat = (x: AlatRingkas) => [x.kode, x.unitKerja.nama, x.ruangan?.nama].filter(Boolean).join(" · ");

const BUANG = new Set("alat unit ruang ruangan yang di dari untuk dan ini itu saya kami tolong ada mana berapa status kondisi cek cari buah nomor kode".split(" "));
/** Kode inventaris utuh lebih dulu; bila tidak ada, semua kata harus cocok pada nama/merek/model/unit/ruangan. */
export async function cariAlat(akses: AksesAllies, teks: string, ambil = MAKS): Promise<{ total: number; alat: AlatRingkas[]; pasti: boolean }> {
  const w = await whereAlat(akses), kode = calonKode(teks);
  if (kode.length) {
    const alat = await prisma.alat.findMany({ where: { ...w, kode: { in: kode.flatMap((k) => [k, k.toUpperCase(), k.toLowerCase()]) } }, select: PILIH, take: ambil });
    if (alat.length) return { total: alat.length, alat, pasti: alat.length === 1 };
  }
  const kata = [...new Set(teks.toLowerCase().match(/[a-z0-9-]{2,}/g) ?? [])].filter((x) => !BUANG.has(x)).slice(0, 6);
  if (!kata.length) return { total: 0, alat: [], pasti: false };
  const where: Prisma.AlatWhereInput = { AND: [w, ...kata.map((k): Prisma.AlatWhereInput => ({ OR: [{ nama: { contains: k } }, { merek: { contains: k } }, { model: { contains: k } }, { kode: { contains: k } }, { unitKerja: { nama: { contains: k } } }, { ruangan: { nama: { contains: k } } }] }))] };
  const [total, alat] = await Promise.all([prisma.alat.count({ where }), prisma.alat.findMany({ where, select: PILIH, orderBy: [{ nama: "asc" }, { kode: "asc" }], take: ambil })]);
  return { total, alat, pasti: total === 1 };
}

const barisAlat = (x: AlatRingkas): Baris => ({ teks: labelAlat(x), sub: `${subAlat(x)} · ${x.kondisi}${x.statusOperasi === "Beroperasi" ? "" : ` · ${x.statusOperasi}`}`, href: tautAlat(x.kode), nada: x.kondisi === "Baik" && x.statusOperasi === "Beroperasi" ? undefined : "awas" });

async function detail(akses: AksesAllies, teks: string): Promise<HasilBaca> {
  const c = await cariAlat(akses, teks);
  if (!c.pasti) return { judul: c.total ? `Ada ${c.total} alat yang cocok` : "Alat tidak ditemukan di data yang boleh Anda lihat", total: c.total, baris: c.alat.map(barisAlat) };
  const x = c.alat[0];
  const [wr, wo, jadwal, em, kal] = await Promise.all([
    akses.data.laporan ? prisma.permintaanKerja.findMany({ where: { alatId: x.id, status: { in: TERBUKA_WR }, NOT: LAPORAN_BATAL }, orderBy: { createdAt: "desc" }, take: 3, select: { nomor: true, status: true, prioritas: true, createdAt: true } }) : [],
    akses.data.tugas ? prisma.perintahKerja.findMany({ where: { alatId: x.id }, orderBy: { createdAt: "desc" }, take: 3, select: { nomor: true, jenis: true, status: true, createdAt: true, tanggalSelesai: true } }) : [],
    akses.data.jadwal ? prisma.jadwalPreventif.findMany({ where: { alatId: x.id, aktif: true }, orderBy: { berikutnya: "asc" }, take: 3, select: { jenisKegiatan: true, berikutnya: true, divalidasiPada: true } }) : [],
    akses.data.em ? prisma.riwayatEm.findFirst({ where: { alatId: x.id }, orderBy: { id: "desc" }, select: { total: true, waktu: true, divalidasiPada: true } }) : null,
    akses.data.kalibrasi ? prisma.kalibrasi.findFirst({ where: { alatId: x.id }, orderBy: [{ tanggal: "desc" }, { id: "desc" }], select: { laik: true, berlakuSampai: true } }) : null,
  ]);
  const ks = kal ? statusKalibrasi(kal, Date.now()) : null;
  return { judul: labelAlat(x), total: 1, baris: [
    barisAlat(x),
    ...(em ? [{ teks: `Nilai EM ${em.total}`, sub: `${fmtTgl(em.waktu)} · ${em.divalidasiPada ? "sudah divalidasi" : "belum divalidasi"}` }] : []),
    ...(ks ? [{ teks: `Kalibrasi: ${ks.label}`, sub: kal?.berlakuSampai ? `berlaku sampai ${fmtTgl(kal.berlakuSampai)}` : undefined, nada: ks.kunci === "bermasalah" ? "bahaya" as const : ks.kunci === "segera" ? "awas" as const : undefined }] : []),
    ...jadwal.map((j) => ({ teks: `${labelKegiatan(j.jenisKegiatan)}: ${fmtTgl(j.berikutnya)}`, sub: j.divalidasiPada ? "jadwal tervalidasi" : "jadwal belum divalidasi" })),
    ...wr.map((r) => ({ teks: `Laporan ${r.nomor}`, sub: `${r.status} · ${r.prioritas} · ${fmtTgl(r.createdAt)}`, href: `/imms/keluhan/${r.nomor}`, nada: "awas" as const })),
    ...wo.map((o) => ({ teks: `${o.jenis} ${o.nomor}`, sub: `${o.status} · ${fmtTgl(o.tanggalSelesai ?? o.createdAt)}`, href: `/imms/perbaikan/${o.nomor}` })),
  ] };
}

async function jadwal(akses: AksesAllies, hari: number): Promise<HasilBaca> {
  const awalHariIni = SELESAI_HARI(0), h = Math.min(Math.max(Math.trunc(hari) || 0, 0), 366);
  const berikutnya = h === 0 ? { lt: awalHariIni } : h === 2 ? { gte: SELESAI_HARI(1), lt: SELESAI_HARI(2) } : { lt: SELESAI_HARI(h) };
  const where: Prisma.JadwalPreventifWhereInput = { aktif: true, berikutnya, alat: await whereAlat(akses) };
  const [total, lewat, isi, pertama] = await Promise.all([
    prisma.jadwalPreventif.count({ where }), prisma.jadwalPreventif.count({ where: { ...where, berikutnya: { lt: awalHariIni } } }),
    prisma.jadwalPreventif.findMany({ where, orderBy: { berikutnya: "asc" }, take: MAKS, select: { jenisKegiatan: true, berikutnya: true, divalidasiPada: true, alat: { select: PILIH } } }),
    prisma.jadwalPreventif.findFirst({ where: { aktif: true, berikutnya: { gte: awalHariIni }, alat: await whereAlat(akses) }, orderBy: { berikutnya: "asc" }, select: { berikutnya: true } }),
  ]);
  const rentang = h === 0 ? "terlambat" : h === 1 ? "sampai hari ini" : h === 2 ? "besok" : `${h} hari ke depan`;
  return { judul: `${total} jadwal ${rentang}${lewat && h > 2 ? `, ${lewat} di antaranya terlambat` : ""}${!total && pertama?.berikutnya ? `. Jadwal terdekat ${fmtTgl(pertama.berikutnya)}` : ""}`, total,
    baris: isi.map((j) => ({ teks: `${fmtTgl(j.berikutnya)} · ${labelKegiatan(j.jenisKegiatan)} · ${labelAlat(j.alat)}`, sub: `${subAlat(j.alat)}${j.divalidasiPada ? "" : " · belum divalidasi"}`, href: tautAlat(j.alat.kode), nada: j.berikutnya && j.berikutnya < awalHariIni ? "bahaya" : undefined })) };
}

async function laporan(akses: AksesAllies, kata: string): Promise<HasilBaca> {
  const nomor = /^WR-/i.test(kata) ? kata.toUpperCase() : null;
  const where: Prisma.PermintaanKerjaWhereInput = { AND: [await whereLaporan(akses), nomor ? { nomor } : { status: { in: TERBUKA_WR }, NOT: LAPORAN_BATAL }, !nomor && kata ? { OR: [{ namaAlat: { contains: kata } }, { unitKerja: { nama: { contains: kata } } }] } : {}] };
  const [total, isi] = await Promise.all([prisma.permintaanKerja.count({ where }), prisma.permintaanKerja.findMany({ where, orderBy: { createdAt: "desc" }, take: 40, select: { nomor: true, namaAlat: true, status: true, prioritas: true, createdAt: true, alat: { select: { kode: true } }, unitKerja: { select: { nama: true } }, perintah: { select: { nomor: true, status: true } } } })]);
  const bobot = ["Darurat", "Tinggi", "Normal", "Rendah"];
  isi.sort((a, b) => bobot.indexOf(a.prioritas) - bobot.indexOf(b.prioritas) || +a.createdAt - +b.createdAt);
  return { judul: nomor ? (total ? `Laporan ${nomor}` : `Laporan ${nomor} tidak ditemukan`) : `${total} laporan belum selesai${kata ? ` untuk "${kata}"` : ""}`, total,
    baris: isi.slice(0, MAKS).map((r) => ({ teks: `${r.nomor} · ${r.namaAlat}`, sub: [r.status, r.prioritas, r.unitKerja?.nama, r.alat?.kode, fmtTgl(r.createdAt), r.perintah ? `${r.perintah.nomor} ${r.perintah.status}` : null].filter(Boolean).join(" · "), href: `/imms/keluhan/${r.nomor}`, nada: r.status === "Selesai" ? "baik" : nadaPrio(r.prioritas) })) };
}

async function kalibrasi(akses: AksesAllies): Promise<HasilBaca> {
  const alat = await prisma.alat.findMany({ where: { AND: [await whereAlat(akses), { jenis: "Medik", kalibrasi: { some: {} } }] }, select: { ...PILIH, kalibrasi: { orderBy: [{ tanggal: "desc" }, { id: "desc" }], take: 1, select: { laik: true, berlakuSampai: true } } } });
  const kini = Date.now();
  const perlu = alat.map((x) => ({ x, k: x.kalibrasi[0], s: statusKalibrasi(x.kalibrasi[0], kini) })).filter((r) => r.s.kunci === "bermasalah" || r.s.kunci === "segera")
    .sort((p, q) => Number(p.k.laik) - Number(q.k.laik) || (p.k.berlakuSampai?.getTime() ?? 0) - (q.k.berlakuSampai?.getTime() ?? 0));
  return { judul: `${perlu.length} alat perlu tindakan kalibrasi (tidak laik, kedaluwarsa, atau habis ≤ 30 hari)`, total: perlu.length,
    baris: perlu.slice(0, MAKS).map(({ x, k, s }) => ({ teks: labelAlat(x), sub: `${subAlat(x)} · ${s.label}${k.berlakuSampai ? ` · sampai ${fmtTgl(k.berlakuSampai)}` : ""}`, href: tautAlat(x.kode), nada: s.kunci === "bermasalah" ? "bahaya" : "awas" })) };
}

async function nilaiEm(akses: AksesAllies, saring: string): Promise<HasilBaca> {
  const alat = await prisma.alat.findMany({ where: { AND: [await whereAlat(akses), { riwayatEm: { some: {} } }] }, select: { ...PILIH, riwayatEm: { orderBy: { id: "desc" }, take: 1, select: { total: true, divalidasiPada: true } } } });
  const belum = alat.filter((x) => !x.riwayatEm[0].divalidasiPada), isi = (saring === "belum_validasi" ? belum : alat).sort((p, q) => q.riwayatEm[0].total - p.riwayatEm[0].total);
  return { judul: saring === "belum_validasi" ? `${belum.length} dari ${alat.length} nilai EM belum divalidasi` : `${alat.length} alat punya nilai EM, diurutkan dari yang tertinggi`, total: isi.length,
    baris: isi.slice(0, MAKS).map((x) => ({ teks: `EM ${x.riwayatEm[0].total} · ${labelAlat(x)}`, sub: `${subAlat(x)}${x.riwayatEm[0].divalidasiPada ? "" : " · belum divalidasi"}`, href: tautAlat(x.kode) })) };
}

async function stok(kata: string, menipis: boolean): Promise<HasilBaca> {
  const semua = (await prisma.barangStok.findMany({ where: { aktif: true, ...(kata ? { OR: [{ nama: { contains: kata } }, { kode: { contains: kata } }, { alatTerkait: { contains: kata } }] } : {}) }, orderBy: { nama: "asc" }, select: { kode: true, nama: true, stok: true, stokMinimum: true, satuan: true, lokasi: true } })).filter((b) => !menipis || b.stok <= b.stokMinimum);
  return { judul: `${semua.length} barang${menipis ? " stoknya di bawah atau sama dengan batas minimum" : kata ? ` cocok dengan "${kata}"` : " di suku cadang & BHP"}`, total: semua.length,
    baris: semua.slice(0, MAKS).map((b) => ({ teks: `${b.nama}: ${b.stok} ${b.satuan}`, sub: `${b.kode} · minimum ${b.stokMinimum}${b.lokasi ? ` · ${b.lokasi}` : ""}`, href: `/imms/suku-cadang?q=${encodeURIComponent(b.nama)}`, nada: b.stok <= b.stokMinimum ? "awas" : undefined })) };
}

async function tugas(akses: AksesAllies): Promise<HasilBaca> {
  const where = { teknisiId: akses.id ?? -1, status: { in: TERBUKA_WO } };
  const [total, isi] = await Promise.all([prisma.perintahKerja.count({ where }), prisma.perintahKerja.findMany({ where, orderBy: [{ jatuhTempo: "asc" }, { createdAt: "asc" }], take: MAKS, select: { nomor: true, jenis: true, status: true, prioritas: true, jatuhTempo: true, alat: { select: PILIH } } })]);
  return { judul: total ? `${total} perintah kerja terbuka atas nama Anda` : "Tidak ada perintah kerja terbuka atas nama Anda", total,
    baris: isi.map((o) => ({ teks: `${o.nomor} · ${o.jenis}${o.alat ? ` · ${labelAlat(o.alat)}` : ""}`, sub: [o.status, o.prioritas, o.alat?.unitKerja.nama, o.jatuhTempo ? `jatuh tempo ${fmtTgl(o.jatuhTempo)}` : null].filter(Boolean).join(" · "), href: `/imms/perbaikan/${o.nomor}`, nada: nadaPrio(o.prioritas) })) };
}

async function ringkasan(akses: AksesAllies): Promise<HasilBaca> {
  const w = await whereAlat(akses), d = akses.data;
  const [aktif, rusak, lap, jd, kal, em, tgs] = await Promise.all([
    prisma.alat.count({ where: w }), prisma.alat.count({ where: { AND: [w, { OR: [{ kondisi: { not: "Baik" } }, { statusOperasi: { not: "Beroperasi" } }] }] } }),
    d.laporan ? laporan(akses, "") : null, d.jadwal ? jadwal(akses, 7) : null, d.kalibrasi ? kalibrasi(akses) : null, d.em ? nilaiEm(akses, "belum_validasi") : null, d.tugas ? tugas(akses) : null,
  ]);
  return { judul: `Ringkasan ${akses.unit ? "unit Anda" : "saat ini"}`, total: aktif, baris: [
    ...(lap ? [{ teks: lap.judul, href: "/imms/keluhan", nada: lap.total ? "awas" as const : "baik" as const }] : []),
    ...(tgs ? [{ teks: tgs.judul, href: "/imms/perbaikan" }] : []),
    ...(jd ? [{ teks: jd.judul, href: "/imms/jadwal", nada: jd.baris.some((b) => b.nada === "bahaya") ? "bahaya" as const : undefined }] : []),
    ...(kal ? [{ teks: kal.judul, nada: kal.total ? "awas" as const : "baik" as const }] : []),
    ...(em ? [{ teks: em.judul, href: "/imms/nilai-em" }] : []),
    { teks: `${aktif} alat aktif, ${rusak} di antaranya rusak atau tidak beroperasi`, href: "/imms/inventaris" },
  ] };
}

/** Satu pintu untuk aturan 0 token maupun fungsi yang dipanggil AI. */
export async function bacaData(akses: AksesAllies, fungsi: FungsiBaca, input: Record<string, unknown>): Promise<HasilBaca> {
  const k = KELOMPOK[fungsi], s = (n: string) => String(input[n] ?? "").trim().slice(0, 120);
  if (!akses.data[k]) return { judul: `Akun Anda tidak punya akses ke ${NAMA[k]}.`, total: 0, baris: [], tolak: true };
  switch (fungsi) {
    case "ringkasan": return ringkasan(akses);
    case "cari_alat": { const c = await cariAlat(akses, s("kata")); return { judul: c.total ? `${c.total} alat cocok` : `Tidak ada alat yang cocok dengan "${s("kata")}"`, total: c.total, baris: c.alat.map(barisAlat) }; }
    case "detail_alat": return detail(akses, s("kode"));
    case "jadwal": return jadwal(akses, Number(s("hari") || 30));
    case "laporan": return laporan(akses, s("kata"));
    case "kalibrasi": return kalibrasi(akses);
    case "nilai_em": return nilaiEm(akses, s("saring"));
    case "stok": return stok(s("kata"), s("menipis") === "ya");
    case "tugas_saya": return tugas(akses);
  }
}
