"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { sesiAksiImms as sesiImms, tolakTamu } from "@/lib/imms-sesi";
import { nomorBerikut } from "@/lib/pemeliharaan";
import { perbaruiEm, tempoBerikut, type JenisKegiatan } from "@/lib/imms";
import { bolehAksi, wewenang, type KodeAksi } from "@/lib/role";
import { kesimpulanInspeksi, putuskanBaris, type BarisUkur } from "@/lib/batas-ukur";
import { kabariSetelahSimpan } from "@/lib/notif-laporan";
import { ramah, type HasilAksi } from "@/lib/aksi-ramah";
import { batalkanWo } from "@/lib/perintah-batal";

/** Sakelar izin peran (Admin → User System); melempar galat yang ditampilkan halaman "Perubahan tidak tersimpan". */
async function wajib(s: { user: { id?: string | null } }, a: KodeAksi) { if (!(await bolehAksi(s.user.id, a))) throw new Error("Peran Anda tidak diizinkan untuk aksi ini (atur di Admin → User System)."); }

/** Wewenang jabatan: validasi (kepala instalasi) / usulan (pimpinan). Mengembalikan keterangan untuk jejak audit. */
async function wajibJabatan(s: { user: { id?: string | null } }, a: "validasi" | "usulan") {
  const w = await wewenang(s.user.id, a);
  if (!w.boleh) throw new Error(a === "validasi" ? "Hanya kepala instalasi yang dapat memvalidasi nilai EM dan jadwal." : "Hanya pimpinan yang dapat memutuskan usulan.");
  return w.pengganti ? ` (admin sistem, belum ada akun ${a === "validasi" ? "kepala instalasi" : "pimpinan"})` : "";
}

const teks = (f: FormData, k: string, maks = 2000) => String(f.get(k) ?? "").trim().slice(0, maks);
const angka = (f: FormData, k: string) => { const v = Number(f.get(k)); return Number.isFinite(v) ? v : NaN; };
const id = (f: FormData, k = "id") => { const v = Number(f.get(k)); if (!Number.isInteger(v) || v <= 0) throw new Error("ID tidak sah"); return v; };
const dalam = (v: number, a: number, b: number) => Number.isInteger(v) && v >= a && v <= b;
const segar = (...p: string[]) => { for (const x of ["/imms", ...p]) revalidatePath(x); };

/* ───────── Nilai EM (F02) ───────── */
export async function simpanEm(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "ubah");
  const alatId = id(f, "alatId"), F = angka(f, "f"), A = angka(f, "a"), M = angka(f, "m");
  if (!dalam(F, 2, 10) || !dalam(A, 1, 5) || !dalam(M, 1, 5)) throw new Error("Skor di luar rentang (F 2–10, A 1–5, M 1–5).");
  const H = teks(f, "hAwal", 3) === "" ? null : angka(f, "hAwal");
  if (H != null && !dalam(H, -2, 2)) throw new Error("Skor H awal di luar rentang (−2 s.d. +2).");
  const alat = await prisma.alat.update({ where: { id: alatId }, data: { emFungsi: F, emRisiko: A, emPemeliharaan: M, emRiwayatAwal: H }, select: { kode: true } });
  const n = await perbaruiEm(alatId, "Penilaian", s.user.email);
  await audit("IMMS: nilai EM", { email: s.user.email, objek: alat.kode, detail: `F${F} A${A} M${M} H${n?.h}${H == null ? "" : ` (H awal ${H})`} = ${n?.total}` });
  segar("/imms/nilai-em", "/imms/jadwal", `/imms/inventaris/${alat.kode}`);
}); }

export async function hitungUlangSemua(): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const alat = await prisma.alat.findMany({ where: { aktif: true, emFungsi: { not: null }, emRisiko: { not: null }, emPemeliharaan: { not: null } }, select: { id: true } });
  for (const a of alat) await perbaruiEm(a.id, "Hitung ulang", s.user.email);
  await audit("IMMS: hitung ulang EM", { email: s.user.email, detail: `${alat.length} alat` });
  segar("/imms/nilai-em", "/imms/jadwal");
}); }

/* ───────── Validasi kepala instalasi (naskah F02, F03) ───────── */
/** Nilai "rid" = id baris RiwayatEm yang tampil di layar; hanya disahkan bila masih penilaian terbaru alat itu. */
export async function validasiEm(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  const ket = await wajibJabatan(s, "validasi");
  const rid = f.getAll("rid").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 1000);
  if (!rid.length) throw new Error("Pilih alat yang divalidasi.");
  const baris = await prisma.riwayatEm.findMany({ where: { id: { in: rid }, divalidasiPada: null }, select: { id: true, alatId: true, total: true, alat: { select: { kode: true } } } });
  const terbaru = new Map((await prisma.riwayatEm.groupBy({ by: ["alatId"], where: { alatId: { in: baris.map((b) => b.alatId) } }, _max: { id: true } })).map((r) => [r.alatId, r._max.id]));
  const sah = baris.filter((b) => terbaru.get(b.alatId) === b.id);
  if (!sah.length) throw new Error("Nilai EM sudah berubah atau sudah divalidasi. Muat ulang halaman.");
  await prisma.riwayatEm.updateMany({ where: { id: { in: sah.map((b) => b.id) }, divalidasiPada: null }, data: { divalidasiOleh: s.user.nama, divalidasiPada: new Date() } });
  await audit("IMMS: validasi nilai EM", { email: s.user.email, objek: sah.length === 1 ? sah[0].alat.kode : `${sah.length} alat`, detail: `${sah.slice(0, 20).map((b) => `${b.alat.kode}=${b.total}`).join(", ")}${sah.length > 20 ? ", …" : ""}${ket}` });
  segar("/imms/nilai-em", ...(sah.length === 1 ? [`/imms/inventaris/${sah[0].alat.kode}`] : []));
}); }

/** Nilai "jid" = "id:interval" jadwal yang tampil; ditolak bila intervalnya sudah berubah sejak halaman dibuka. */
export async function validasiJadwal(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  const ket = await wajibJabatan(s, "validasi");
  const pilih = new Map(f.getAll("jid").map((v) => String(v).split(":").map(Number) as [number, number]).filter(([a, b]) => a > 0 && b > 0).slice(0, 1000));
  if (!pilih.size) throw new Error("Pilih jadwal yang divalidasi.");
  const baris = (await prisma.jadwalPreventif.findMany({ where: { id: { in: [...pilih.keys()] }, aktif: true, divalidasiPada: null }, select: { id: true, intervalHari: true, jenisKegiatan: true, alat: { select: { kode: true } } } })).filter((j) => pilih.get(j.id) === j.intervalHari);
  if (!baris.length) throw new Error("Jadwal sudah berubah atau sudah divalidasi. Muat ulang halaman.");
  const ids = baris.map((j) => j.id);
  await prisma.jadwalPreventif.updateMany({ where: { id: { in: ids }, divalidasiPada: null }, data: { divalidasiOleh: s.user.nama, divalidasiPada: new Date() } });
  await prisma.perintahKerja.updateMany({ where: { jadwalId: { in: ids }, status: { in: ["Terbuka", "Dikerjakan"] } }, data: { jadwalBelumValid: false } });
  await audit("IMMS: validasi jadwal", { email: s.user.email, objek: baris.length === 1 ? baris[0].alat.kode : `${baris.length} jadwal`, detail: `${baris.slice(0, 20).map((j) => `${j.alat.kode} ${j.jenisKegiatan ?? ""} ${j.intervalHari} hari`).join(", ")}${baris.length > 20 ? ", …" : ""}${ket}` });
  segar("/imms/jadwal");
}); }

/* ───────── Pemeliharaan terencana (F04) ───────── */
export async function buatPerintahJadwal(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  const j = await prisma.jadwalPreventif.findUnique({ where: { id: id(f) }, include: { alat: { select: { nama: true, kode: true } } } });
  if (!j) throw new Error("Jadwal tidak ditemukan");
  await wajib(s, "proses");
  // Jenis kegiatan mengikuti jadwalnya; hanya jadwal lama yang belum dipilah memakai pilihan teknisi.
  const jenis: JenisKegiatan = (j.jenisKegiatan ?? teks(f, "jenis")) === "Inspeksi" ? "Inspeksi" : "Preventif";
  const ada = await prisma.perintahKerja.findFirst({ where: { jadwalId: j.id, jenis, status: { in: ["Terbuka", "Dikerjakan"] } } });
  if (ada) redirect(`/imms/perbaikan/${ada.nomor}`);
  const wo = await prisma.perintahKerja.create({
    data: { nomor: await nomorBerikut("WO"), alatId: j.alatId, jadwalId: j.id, jenis, jatuhTempo: j.berikutnya, jadwalBelumValid: j.jenisKegiatan != null && !j.divalidasiPada, prioritas: "Normal", teknisiId: Number(s.user.id) || null,
      deskripsi: `${jenis === "Inspeksi" ? "Inspeksi" : "Pemeliharaan terencana"} ${j.alat.nama} (${j.alat.kode})`, checklist: jenis === "Preventif" ? j.checklist : null },
  });
  await audit("IMMS: buat perintah kerja", { email: s.user.email, objek: wo.nomor, detail: jenis });
  segar("/imms/jadwal", "/imms/terencana", "/imms/inspeksi");
  redirect(`/imms/perbaikan/${wo.nomor}`);
}); }

export async function buatInspeksiAlat(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  const alat = await prisma.alat.findUnique({ where: { id: id(f, "alatId") }, select: { id: true, nama: true, kode: true } });
  if (!alat) throw new Error("Alat tidak ditemukan");
  await wajib(s, "proses");
  const buka = await prisma.perintahKerja.findFirst({ where: { alatId: alat.id, jenis: "Inspeksi", status: { in: ["Terbuka", "Dikerjakan"] } }, select: { nomor: true } });
  if (buka) redirect(`/imms/perbaikan/${buka.nomor}`);
  // Jadwal inspeksi yang jatuh tempo ≤ 30 hari lagi ikut dipenuhi oleh inspeksi ini.
  const j = await prisma.jadwalPreventif.findFirst({ where: { alatId: alat.id, jenisKegiatan: "Inspeksi", aktif: true, berikutnya: { lte: new Date(Date.now() + 30 * 86_400_000) } } });
  const wo = await prisma.perintahKerja.create({ data: { nomor: await nomorBerikut("WO"), alatId: alat.id, jenis: "Inspeksi", ...(j ? { jadwalId: j.id, jatuhTempo: j.berikutnya, jadwalBelumValid: !j.divalidasiPada } : {}), teknisiId: Number(s.user.id) || null, deskripsi: `Inspeksi ${alat.nama} (${alat.kode})` } });
  await audit("IMMS: buat perintah kerja", { email: s.user.email, objek: wo.nomor, detail: "Inspeksi" });
  redirect(`/imms/perbaikan/${wo.nomor}`);
}); }

async function tutupJadwal(jadwalId: number | null) {
  if (!jadwalId) return;
  const j = await prisma.jadwalPreventif.findUnique({ where: { id: jadwalId } });
  if (j) await prisma.jadwalPreventif.update({ where: { id: j.id }, data: { terakhir: new Date(), berikutnya: await tempoBerikut(j, new Date(Date.now() + j.intervalHari * 86_400_000)) } });
}

/** Simpan lembar kerja hasil pemeriksaan: tepat satu per perintah kerja preventif/inspeksi (naskah Tabel 3.8). */
function dataLembar(wo: { id: number; nomor: string; alatId: number | null }, kegiatan: JenisKegiatan, s: { user: { nama: string; email?: string | null } }, d: { data: object; laik: boolean | null; catatan: string; template?: string | null }) {
  if (!wo.alatId) return null;
  const isi = { kegiatan, tanggal: new Date(), data: JSON.stringify(d.data), hasil: d.laik === false ? "Memerlukan pemeliharaan" : "Lolos", kesimpulan: d.laik == null ? null : d.laik ? "Laik" : "Tidak laik", catatan: d.catatan || null, template: d.template ?? null, status: "Selesai", pemeriksa: s.user.nama, emailPemeriksa: s.user.email ?? null };
  return prisma.lembarKerja.upsert({ where: { woId: wo.id }, create: { nomor: `LK-${wo.nomor}`, woId: wo.id, alatId: wo.alatId, ...isi }, update: isi });
}

export async function selesaikanTerencana(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wo = await prisma.perintahKerja.findUnique({ where: { id: id(f) } });
  if (!wo || wo.jenis !== "Preventif") throw new Error("Perintah kerja tidak sah");
  if (wo.status === "Selesai" || wo.status === "Batal") throw new Error("Perintah kerja sudah ditutup");
  const dipilih = f.getAll("butir").map(String), catatan = teks(f, "tindakan");
  const butir = (wo.checklist ?? "").split(/\r?\n/).map((b) => b.replace(/^\[[ xX]\]\s*/, "").trim()).filter(Boolean).map((b) => ({ butir: b, done: dipilih.includes(b) }));
  const belum = butir.filter((b) => !b.done);
  if (belum.length && catatan.length < 5) throw new Error(`${belum.length} butir belum dikerjakan. Centang, atau tulis alasannya di catatan pelaksanaan.`);
  const uji = teks(f, "ujiFungsi") === "Tidak laik" ? "Tidak laik" : "Laik", sukuCadang = teks(f, "sukuCadang") || null;
  const lembar = dataLembar(wo, "Preventif", s, { laik: uji === "Laik", catatan, data: { apparatus: [], kualitatif: [], kuantitatif: [], preventif: butir, emas: { bahan: sukuCadang } } });
  await prisma.$transaction([
    prisma.perintahKerja.update({ where: { id: wo.id }, data: { checklist: butir.map((b) => `${b.done ? "[x]" : "[ ]"} ${b.butir}`).join("\n"), tindakan: catatan || null, sukuCadang, biaya: Math.max(0, angka(f, "biaya") || 0), ujiFungsi: uji, status: "Selesai", tanggalMulai: wo.tanggalMulai ?? wo.createdAt, tanggalSelesai: new Date() } }),
    ...(lembar ? [lembar] : []),
  ]);
  await tutupJadwal(wo.jadwalId);
  if (wo.alatId && uji === "Tidak laik") await laporKerusakan(wo.alatId, `Hasil pemeliharaan terencana ${wo.nomor}: alat tidak laik pakai. ${catatan}`, s.user);
  await audit("IMMS: pemeliharaan terencana selesai", { email: s.user.email, objek: wo.nomor, detail: `${uji}${belum.length ? `; ${belum.length} butir tidak dikerjakan` : ""}` });
  segar("/imms/terencana", "/imms/jadwal", `/imms/perbaikan/${wo.nomor}`);
}); }

/* ───────── Inspeksi (F05) ───────── */
export async function simpanInspeksi(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wo = await prisma.perintahKerja.findUnique({ where: { id: id(f) } });
  if (!wo || wo.jenis !== "Inspeksi") throw new Error("Perintah kerja tidak sah");
  if (wo.status === "Selesai" || wo.status === "Batal") throw new Error("Perintah kerja sudah ditutup");
  const ada = teks(f, "keberadaan", 40) !== "Tidak ada";
  // Hasil ukur: parameter, batas, dan angka dikirim per baris; putusannya dihitung ulang di server.
  const ukur: BarisUkur[] = [];
  for (let i = 0; ada && i < 40 && f.has(`u_par_${i}`); i++) {
    const b = { kelompok: teks(f, `u_kel_${i}`) === "kinerja" ? "kinerja" as const : "listrik" as const, parameter: teks(f, `u_par_${i}`, 120), kriteria: teks(f, `u_kri_${i}`, 80), ukur: teks(f, `u_ukur_${i}`, 40) };
    if (!b.parameter || !b.ukur) continue;
    const p = putuskanBaris({ ...b, pilihan: teks(f, `u_pilih_${i}`, 4) });
    if (!p.hasil) throw new Error(`${b.parameter}: hasil "${b.ukur}" tidak dapat dibandingkan otomatis dengan batas "${b.kriteria || "-"}". Pilih Lolos atau Gagal.`);
    ukur.push({ ...b, ...p });
  }
  const listrik = ukur.filter((u) => u.kelompok === "listrik"), kinerja = ukur.filter((u) => u.kelompok === "kinerja");
  const hasil = {
    keberadaan: ada ? "Ada" : "Tidak ada", kondisi: teks(f, "kondisi", 40), kelengkapan: teks(f, "kelengkapan", 500),
    keselamatan: listrik.length ? (listrik.some((u) => u.hasil === "fail") ? "Tidak lolos" : "Lolos") : "Tidak diuji",
    unjukKerja: kinerja.some((u) => u.hasil === "fail") ? "Tidak sesuai" : ["Sesuai", "Tidak sesuai", "Tidak diuji"].includes(teks(f, "unjukKerja", 40)) ? teks(f, "unjukKerja", 40) : "Tidak diuji",
    alatUkur: teks(f, "alatUkur", 200), masalah: teks(f, "masalah", 20), catatan: teks(f, "catatan", 1000),
  };
  const sistem = kesimpulanInspeksi({ keberadaan: hasil.keberadaan, masalahAlat: hasil.masalah === "Alat", unjukKerja: hasil.unjukKerja, keselamatan: hasil.keselamatan, ukur });
  const ubah = teks(f, "ubahKesimpulan", 20), alasanUbah = teks(f, "alasanUbah", 500);
  let laik = sistem.laik;
  if (laik != null && (ubah === "Laik" || ubah === "Tidak laik") && (ubah === "Laik") !== laik) {
    if (alasanUbah.length < 10) throw new Error("Tuliskan alasan mengubah kesimpulan sistem (minimal 10 huruf).");
    laik = ubah === "Laik";
  }
  const diubah = laik !== sistem.laik;
  const emas = { ...hasil, kesimpulanSistem: sistem.laik == null ? "Alat tidak ditemukan" : sistem.laik ? "Laik" : "Tidak laik", sebab: sistem.sebab, ...(diubah ? { alasanUbah } : {}) };
  const lembar = dataLembar(wo, "Inspeksi", s, { laik, catatan: hasil.catatan, template: teks(f, "template", 120) || null, data: { apparatus: hasil.alatUkur ? [{ nama: hasil.alatUkur, sn: "" }] : [], kualitatif: [], kuantitatif: ukur.map((u) => ({ ...u, set: "" })), preventif: [], emas } });
  await prisma.$transaction([
    prisma.perintahKerja.update({ where: { id: wo.id }, data: { ujiFungsi: laik == null ? null : laik ? "Laik" : "Tidak laik", tindakan: ada ? hasil.catatan || null : `Alat tidak ditemukan saat inspeksi. ${hasil.catatan}`.trim(), status: "Selesai", tanggalMulai: wo.tanggalMulai ?? wo.createdAt, tanggalSelesai: new Date() } }),
    ...(lembar ? [lembar] : []),
  ]);
  await tutupJadwal(wo.jadwalId);
  if (wo.alatId && laik === false) await laporKerusakan(wo.alatId, `Temuan inspeksi ${wo.nomor}: tidak laik (${(diubah ? [alasanUbah] : sistem.sebab).join("; ")}). ${hasil.catatan}`.trim(), s.user);
  if (wo.alatId && hasil.masalah === "Aksesoris") await prisma.alat.update({ where: { id: wo.alatId }, data: { catatan: `Laporan kondisi aksesoris (${wo.nomor}): ${hasil.kelengkapan || hasil.catatan}`.slice(0, 2000) } });
  if (wo.alatId && ada) await prisma.alat.update({ where: { id: wo.alatId }, data: { tanggalInventarisasi: new Date() } });
  await audit("IMMS: inspeksi", { email: s.user.email, objek: wo.nomor, detail: `${laik == null ? "Alat tidak ditemukan" : laik ? "Laik" : "Tidak laik"}; ${ukur.length} hasil ukur${diubah ? `; kesimpulan sistem diubah: ${alasanUbah}` : ""}` });
  segar("/imms/inspeksi", "/imms/jadwal", "/imms/keluhan", `/imms/perbaikan/${wo.nomor}`);
}); }

/* ───────── Perbaikan (F06) — alur Permenkes 65/2016 ───────── */
async function laporKerusakan(alatId: number, keluhan: string, u: { id?: string | null; nama: string; email?: string | null }) {
  const alat = await prisma.alat.findUnique({ where: { id: alatId }, select: { nama: true, unitKerjaId: true, lokasi: true } });
  if (!alat) return null;
  const wr = await prisma.permintaanKerja.create({ data: { nomor: await nomorBerikut("WR"), alatId, namaAlat: alat.nama, unitKerjaId: alat.unitKerjaId, lokasi: alat.lokasi, pelapor: u.nama, pelaporId: Number(u.id) || null, kontak: u.email ?? null, keluhan: keluhan.slice(0, 2000), prioritas: "Tinggi" } });
  await audit("IMMS: laporan keluhan", { email: u.email, objek: wr.nomor, detail: `${alat.nama} — Tinggi (otomatis)` });
  await kabariSetelahSimpan(wr.id);
  return wr;
}

export async function buatKeluhan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Viewer");
  tolakTamu(s);
  const alat = await prisma.alat.findUnique({ where: { id: id(f, "alatId") }, select: { id: true, nama: true, unitKerjaId: true, lokasi: true } });
  if (!alat) throw new Error("Alat tidak ditemukan");
  if (s.user.peran === "Viewer" && s.user.unitKerjaId && s.user.unitKerjaId !== alat.unitKerjaId) throw new Error("Alat di luar unit kerja Anda.");
  const keluhan = teks(f, "keluhan");
  if (keluhan.length < 5) throw new Error("Tuliskan keluhan.");
  const prioritas = ["Darurat", "Tinggi", "Normal", "Rendah"].includes(teks(f, "prioritas")) ? teks(f, "prioritas") : "Normal";
  const wr = await prisma.permintaanKerja.create({ data: { nomor: await nomorBerikut("WR"), alatId: alat.id, namaAlat: alat.nama, unitKerjaId: alat.unitKerjaId, lokasi: alat.lokasi, pelapor: s.user.nama, pelaporId: Number(s.user.id) || null, kontak: s.user.email, keluhan, prioritas, status: "Ditinjau" } });
  await kabariSetelahSimpan(wr.id);
  await audit("IMMS: laporan keluhan", { email: s.user.email, objek: wr.nomor, detail: prioritas });
  segar("/imms/keluhan");
  redirect("/imms/keluhan?dibuat=" + wr.nomor);
}); }

export async function terimaKeluhan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wr = await prisma.permintaanKerja.findUnique({ where: { id: id(f) }, include: { perintah: true } });
  if (!wr) throw new Error("Laporan tidak ditemukan");
  if (wr.perintah) redirect(`/imms/perbaikan/${wr.perintah.nomor}`);
  const prioritas = ["Darurat", "Tinggi", "Normal", "Rendah"].includes(teks(f, "prioritas")) ? teks(f, "prioritas") : wr.prioritas;
  const wo = await prisma.perintahKerja.create({ data: { nomor: await nomorBerikut("WO"), permintaanId: wr.id, alatId: wr.alatId, jenis: "Korektif", prioritas, deskripsi: wr.keluhan, teknisiId: Number(s.user.id) || null, tanggapanPada: new Date() } });
  await prisma.permintaanKerja.update({ where: { id: wr.id }, data: { status: "Diproses", prioritas } });
  if (wr.alatId) await prisma.alat.update({ where: { id: wr.alatId }, data: { statusOperasi: "Tidak beroperasi", alasanTidakOperasi: "Dalam perbaikan" } });
  await audit("IMMS: keluhan diterima", { email: s.user.email, objek: wo.nomor, detail: wr.nomor });
  redirect(`/imms/perbaikan/${wo.nomor}`);
}); }

export async function tolakKeluhan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wr = await prisma.permintaanKerja.update({ where: { id: id(f) }, data: { status: "Ditolak", catatanPetugas: teks(f, "alasan") || "Ditolak" } });
  await audit("IMMS: keluhan ditolak", { email: s.user.email, objek: wr.nomor });
  segar("/imms/keluhan");
}); }

export async function simpanAnalisis(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wo = await prisma.perintahKerja.findUnique({ where: { id: id(f) } });
  if (!wo || wo.status === "Selesai" || wo.status === "Batal") throw new Error("Perintah kerja sudah ditutup");
  const analisis = teks(f, "analisis");
  if (analisis.length < 3) throw new Error("Isi analisis kerusakan.");
  const pelaksana = teks(f, "pelaksana") === "Pihak Ketiga" ? "Pihak Ketiga" : "Internal";
  const perluSukuCadang = f.get("perluSukuCadang") === "1";
  const perluUsulan = pelaksana === "Pihak Ketiga" || perluSukuCadang;
  const usulan = teks(f, "usulan");
  if (perluUsulan && usulan.length < 5) throw new Error("Isi usulan: suku cadang yang diperlukan / alasan tidak dapat diperbaiki internal.");
  const biaya = angka(f, "perkiraanBiaya");
  await prisma.perintahKerja.update({
    where: { id: wo.id },
    data: { analisis, analisisPada: wo.analisisPada ?? new Date(), pelaksana, perluSukuCadang, // analisis pertama = akhir waktu tanggap
      tanggapanPada: wo.tanggapanPada ?? new Date(),
      usulan: perluUsulan ? usulan : null, perkiraanBiaya: perluUsulan && biaya >= 0 ? biaya : null,
      usulanStatus: perluUsulan ? "Diajukan" : null, usulanOleh: perluUsulan ? s.user.nama : null, usulanPada: perluUsulan ? new Date() : null, usulanCatatan: null, usulanDiputuskanOleh: null, usulanDiputuskanPada: null,
      ...(perluUsulan ? {} : { status: "Dikerjakan", tanggalMulai: wo.tanggalMulai ?? new Date() }) },
  });
  if (perluSukuCadang && wo.alatId) await prisma.alat.update({ where: { id: wo.alatId }, data: { alasanTidakOperasi: "Menunggu suku cadang" } });
  await audit("IMMS: analisis kerusakan", { email: s.user.email, objek: wo.nomor, detail: `${pelaksana}${perluUsulan ? "; usulan diajukan" : ""}` });
  segar("/imms/perbaikan", "/imms/persetujuan", `/imms/perbaikan/${wo.nomor}`);
}); }

/** Satu formulir, dua tombol. Tombolnya wajib terkirim: tanpa itu tidak ada yang disetujui diam-diam. */
export async function putusUsulan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const p = teks(f, "putusan", 10);
  if (p !== "setuju" && p !== "tolak") throw new Error("Pilih Setujui atau Tolak.");
  await putuskanUsulan(f, p === "setuju");
}); }

async function putuskanUsulan(f: FormData, setuju: boolean) {
  const s = await sesiImms("Operator");
  const ket = await wajibJabatan(s, "usulan");
  const wo = await prisma.perintahKerja.findUnique({ where: { id: id(f) } });
  if (!wo || wo.usulanStatus !== "Diajukan" || wo.status === "Batal") throw new Error("Usulan tidak menunggu persetujuan");
  const catatan = teks(f, "catatan", 1000);
  if (!setuju && catatan.length < 3) throw new Error("Tuliskan alasan penolakan.");
  await prisma.perintahKerja.update({ where: { id: wo.id }, data: { usulanStatus: setuju ? "Disetujui" : "Ditolak", usulanDiputuskanOleh: s.user.nama, usulanDiputuskanPada: new Date(), usulanCatatan: `${catatan || (setuju ? "Disetujui" : "")} — ${s.user.nama}, ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}` } });
  await audit("IMMS: keputusan usulan", { email: s.user.email, objek: wo.nomor, detail: (setuju ? "Disetujui" : `Ditolak: ${catatan}`) + ket });
  segar("/imms/persetujuan", "/imms/perbaikan", `/imms/perbaikan/${wo.nomor}`);
}

export async function mulaiPerbaikan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wo = await prisma.perintahKerja.findUnique({ where: { id: id(f) } });
  if (!wo) throw new Error("Tidak ditemukan");
  if (wo.status === "Batal") throw new Error("Perintah kerja sudah dibatalkan");
  if (wo.usulanStatus === "Diajukan" || wo.usulanStatus === "Ditolak") throw new Error("Usulan belum disetujui pimpinan.");
  await prisma.perintahKerja.update({ where: { id: wo.id }, data: { status: "Dikerjakan", tanggalMulai: wo.tanggalMulai ?? new Date(), tanggapanPada: wo.tanggapanPada ?? new Date() } });
  await audit("IMMS: perbaikan dimulai", { email: s.user.email, objek: wo.nomor });
  segar(`/imms/perbaikan/${wo.nomor}`, "/imms/perbaikan");
}); }

export async function selesaikanPerbaikan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "proses");
  const wo = await prisma.perintahKerja.findUnique({ where: { id: id(f) } });
  if (!wo || wo.jenis !== "Korektif") throw new Error("Perintah kerja tidak sah");
  if (wo.status === "Batal") throw new Error("Perintah kerja sudah dibatalkan");
  if (!wo.tanggalMulai) throw new Error("Perbaikan belum dimulai.");
  const tindakan = teks(f, "tindakan");
  if (tindakan.length < 5) throw new Error("Isi laporan hasil perbaikan.");
  const uji = teks(f, "ujiFungsi") === "Tidak laik" ? "Tidak laik" : "Laik";
  await prisma.perintahKerja.update({ where: { id: wo.id }, data: { tindakan, sukuCadang: teks(f, "sukuCadang") || null, biaya: Math.max(0, angka(f, "biaya") || 0), ujiFungsi: uji, status: "Selesai", tanggalSelesai: new Date() } });
  if (wo.permintaanId) await prisma.permintaanKerja.update({ where: { id: wo.permintaanId }, data: { status: "Selesai", catatanPetugas: tindakan.slice(0, 1000) } });
  if (wo.alatId) {
    await prisma.alat.update({ where: { id: wo.alatId }, data: uji === "Laik" ? { kondisi: "Baik", statusOperasi: "Beroperasi", alasanTidakOperasi: null } : { kondisi: "Rusak Berat", statusOperasi: "Tidak beroperasi", alasanTidakOperasi: "Rusak tidak dapat diperbaiki" } });
    await perbaruiEm(wo.alatId, "Perbaikan selesai", s.user.email); // riwayat kerusakan berubah → EM & jadwal dihitung ulang
  }
  await audit("IMMS: perbaikan selesai", { email: s.user.email, objek: wo.nomor, detail: `Uji fungsi: ${uji}` });
  segar("/imms/perbaikan", "/imms/keluhan", "/imms/nilai-em", `/imms/perbaikan/${wo.nomor}`);
}); }

export async function batalkanPerintah(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const wo = await batalkanWo(id(f), teks(f, "alasan"));
  if ("error" in wo) throw new Error(wo.error);
  await audit("IMMS: perintah kerja dibatalkan", { email: s.user.email, objek: wo.nomor, detail: wo.pulih ? "alat kembali beroperasi" : null });
  segar("/imms/perbaikan", "/imms/persetujuan", "/imms/keluhan", "/imms/inventaris", `/imms/perbaikan/${wo.nomor}`);
  if (wo.pulih) return { info: "Perintah kerja dibatalkan. Status alat kembali Beroperasi. Ubah di kartu alat bila alatnya memang rusak." };
  if (wo.alat === "Tidak beroperasi") return { info: "Perintah kerja dibatalkan. Status alat tetap Tidak beroperasi. Periksa di kartu alat." };
}); }

/* ───────── Usulan penghapusan alat (naskah F01, pengelola aset) ───────── */
export async function usulkanPenghapusan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, "buat");
  const pilih = teks(f, "alat", 400), kode = pilih.includes(" — ") ? pilih.slice(pilih.lastIndexOf(" — ") + 3).trim() : pilih;
  const alat = kode ? await prisma.alat.findUnique({ where: { kode }, select: { id: true, kode: true, nama: true } }) : null;
  if (!alat) throw new Error("Pilih alat dari daftar yang muncul saat mengetik nama atau kode.");
  const { buatUsulanPenghapusan } = await import("@/lib/penghapusan");
  const r = await buatUsulanPenghapusan({ alatId: alat.id, alasan: teks(f, "alasan", 60), tujuan: teks(f, "tujuan", 60), keterangan: teks(f, "keterangan", 500), pengusul: s.user.nama });
  if ("error" in r) throw new Error(r.error);
  await audit("penghapusan.ajukan", { email: s.user.email, objek: r.nomor, detail: `EMAS: ${alat.nama} (${alat.kode})` });
  segar("/imms/penghapusan");
  redirect(`/imms/penghapusan?ok=${r.nomor}`);
}); }

/* ───────── Kelola data alat (CMS) — tabel Alat yang sama dengan STARS ───────── */
const KONDISI = ["Baik", "Rusak Ringan", "Rusak Berat", "Afkir"];
export async function simpanAlat(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Operator");
  await wajib(s, f.get("id") ? "ubah" : "buat");
  if (process.env.STARS_MODE === "internet") throw new Error("Server mode internet bersifat baca saja.");
  const idLama = Number(f.get("id")) || null;
  const kode = teks(f, "kode", 60), nama = teks(f, "nama", 200), unitKerjaId = Number(f.get("unitKerjaId"));
  if (!kode || !nama || !Number.isInteger(unitKerjaId) || unitKerjaId <= 0) throw new Error("Kode, nama, dan unit kerja wajib diisi.");
  if (!(await prisma.unitKerja.findUnique({ where: { id: unitKerjaId } }))) throw new Error("Unit kerja tidak dikenal.");
  const ruanganId = Number(f.get("ruanganId")) || null;
  if (ruanganId && !(await prisma.ruangan.findFirst({ where: { id: ruanganId, unitKerjaId } }))) throw new Error("Ruangan bukan milik unit kerja itu.");
  const bentrok = await prisma.alat.findUnique({ where: { kode }, select: { id: true } });
  if (bentrok && bentrok.id !== idLama) throw new Error(`Kode ${kode} sudah dipakai alat lain.`);
  const thn = Number(f.get("tahunPerolehan"));
  const kondisi = teks(f, "kondisi");
  const statusOperasi = teks(f, "statusOperasi") === "Tidak beroperasi" ? "Tidak beroperasi" : "Beroperasi";
  const data = {
    kode, nama, unitKerjaId, ruanganId,
    merek: teks(f, "merek", 120) || null, model: teks(f, "model", 120) || null, nomorSeri: teks(f, "nomorSeri", 120) || null,
    kategori: teks(f, "kategori", 120) || null, kodeAspak: teks(f, "kodeAspak", 60) || null, udi: teks(f, "udi", 200) || null,
    jenis: teks(f, "jenis") === "Non Medik" ? "Non Medik" : "Medik",
    kondisi: KONDISI.includes(kondisi) ? kondisi : "Baik", statusOperasi,
    alasanTidakOperasi: statusOperasi === "Tidak beroperasi" ? teks(f, "alasanTidakOperasi", 120) || null : null,
    tahunPerolehan: Number.isInteger(thn) && thn >= 1950 && thn <= 2100 ? thn : null,
    catatan: teks(f, "catatan") || null,
  };
  const a = idLama ? await prisma.alat.update({ where: { id: idLama }, data }) : await prisma.alat.create({ data });
  await audit(idLama ? "IMMS: ubah alat" : "IMMS: tambah alat", { email: s.user.email, objek: a.kode, detail: a.nama });
  segar("/imms/inventaris", "/imms/data-alat", `/imms/inventaris/${a.kode}`, "/admin/alat");
  redirect(`/imms/inventaris/${encodeURIComponent(a.kode)}`);
}); }

/* ───────── Sinkron TRILUX (arsip) ───────── */
export async function sinkronSekarang(): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const { sinkronTrilux, sinkronAktif } = await import("@/lib/sinkron-trilux");
  if (!sinkronAktif()) throw new Error("TRILUX_DB_URL belum diisi di server.");
  const { pastikanEntitas, pastikanSinkron } = await import("@/lib/hasil-sinkron");
  const hasil = await sinkronTrilux(s.user.email ?? "admin").catch((e: unknown) => { console.error("[sinkron TRILUX Lite]", e); return null; });
  segar("/imms/sinkron", "/imms/inventaris", "/imms/perbaikan", "/imms/kalibrasi", "/imms/keluhan", "/imms/suku-cadang", "/imms/jadwal");
  if (hasil) pastikanEntitas("TRILUX Lite", hasil); else pastikanSinkron("TRILUX Lite", "FAILED");
}); }

export type StatusTamu = { token?: string; sampai?: string; error?: string; ok?: string } | undefined;

/** Admin: buat tautan pratinjau baca-saja (menggantikan tautan lama). */
export async function buatTautanTamu(_p: StatusTamu, f: FormData): Promise<StatusTamu> {
  const s = await sesiImms("Admin");
  const hari = [1, 3, 7, 14, 30].includes(Number(f.get("hari"))) ? Number(f.get("hari")) : 7;
  const { buatTamu } = await import("@/lib/tamu");
  const r = await buatTamu(hari, s.user.email ?? null, teks(f, "ket", 120) || null);
  await audit("IMMS: tautan tamu dibuat", { email: s.user.email, detail: `${hari} hari${teks(f, "ket") ? ` · ${teks(f, "ket", 120)}` : ""}` });
  return { ...r, ok: "Tautan dibuat." };
}

export async function cabutTautanTamu(): Promise<StatusTamu> {
  const s = await sesiImms("Admin");
  const { cabutTamu } = await import("@/lib/tamu");
  await cabutTamu(s.user.email ?? null);
  await audit("IMMS: tautan tamu dicabut", { email: s.user.email });
  return { ok: "Tautan dicabut. Tautan lama tidak bisa dipakai lagi." };
}

/** Admin: nyalakan / matikan Mode Dosen Pembimbing (alamat EMAS langsung terbuka, baca saja). */
export async function aturModeDosen(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const hari = Number(f.get("hari")) || 0;
  const { aturDosen } = await import("@/lib/tamu");
  await aturDosen([1, 3, 7, 14, 30].includes(hari) ? hari : null, s.user.email ?? null);
  await audit(hari ? "IMMS: mode dosen aktif" : "IMMS: mode dosen mati", { email: s.user.email, detail: hari ? `${hari} hari` : null });
  revalidatePath("/imms/akun");
}); }

/** Keluar dari EMAS ke halaman masuk EMAS (bukan Beranda, agar Mode Dosen tidak langsung masuk lagi). */
export async function keluarImms() {
  const { signOut } = await import("@/auth");
  await signOut({ redirect: false });
  redirect("/imms/login");
}

/** Hapus laporan keluhan / perintah kerja yang salah input atau tidak jadi (Admin). WO "Selesai" tidak dapat dihapus. */
export async function hapusKeluhan(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  await wajib(s, "hapus");
  const { hapusPermintaan } = await import("@/lib/pemeliharaan-hapus");
  const h = await hapusPermintaan(id(f));
  if ("error" in h) throw new Error(h.error);
  await audit("IMMS: laporan dihapus", { email: s.user.email, detail: h.ok });
  segar("/imms/keluhan", "/imms/perbaikan");
}); }

export async function hapusPerintahImms(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  await wajib(s, "hapus");
  const { hapusPerintah } = await import("@/lib/pemeliharaan-hapus");
  const h = await hapusPerintah(id(f));
  if ("error" in h) throw new Error(h.error);
  await audit("IMMS: perintah kerja dihapus", { email: s.user.email, objek: h.nomor, detail: h.ok });
  segar("/imms/keluhan", "/imms/perbaikan");
  redirect("/imms/perbaikan");
}); }

/** EMAS · Sinkron data: jalankan tarik SIMGPS / TRILUX CMMS PLUS sekarang (hanya-baca dari sumber), di latar belakang. */
async function mulaiLatar(nama: string, p: Promise<{ status: string }>, sedangJalan: (e: unknown) => boolean) {
  const { tungguSinkron } = await import("@/lib/hasil-sinkron");
  try { await tungguSinkron(nama, p, sedangJalan); } finally { segar("/imms/sinkron"); }
}

export async function sinkronSimgpsSekarang(): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const { jalankanSinkron, SedangBerjalan, sinkronAktif } = await import("@/lib/integrations/simgps/sync");
  if (!sinkronAktif()) throw new Error("Sinkron SIMGPS belum diaktifkan di server (SIMGPS_SYNC_ENABLED).");
  if (await prisma.simgpsSyncRun.count({ where: { status: "RUNNING", dryRun: false, startedAt: { gt: new Date(Date.now() - 2 * 3_600_000) } } })) throw new Error("Sinkron SIMGPS lain sedang berjalan.");
  await audit("simgps.sinkron.manual", { email: s.user.email, objek: "EMAS · Sinkron sekarang" });
  await mulaiLatar("SIMGPS", jalankanSinkron({ trigger: "MANUAL", oleh: s.user.email, log: (x) => console.log(`[simgps] ${x}`) }), (e) => e instanceof SedangBerjalan);
}); }

export async function sinkronTriluxPlusSekarang(): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const { sinkronTriluxPlus, TpSedangBerjalan, tpTerkonfigurasi } = await import("@/lib/integrations/triluxplus/sync");
  if (!tpTerkonfigurasi()) throw new Error("Akun TRILUX CMMS PLUS belum diisi di server.");
  if (await prisma.triluxPlusSyncRun.count({ where: { status: "RUNNING", dryRun: false, startedAt: { gt: new Date(Date.now() - 2 * 3_600_000) } } })) throw new Error("Sinkron TRILUX CMMS PLUS lain sedang berjalan.");
  await audit("triluxplus.sinkron.manual", { email: s.user.email, objek: "EMAS · Sinkron sekarang" });
  await mulaiLatar("TRILUX CMMS PLUS", sinkronTriluxPlus({ trigger: "MANUAL", oleh: s.user.email, log: (x) => console.log(`[triluxplus] ${x}`) }), (e) => e instanceof TpSedangBerjalan);
}); }

/* ───────── Nomenklatur dari Google Spreadsheet ───────── */
const segarNomenklatur = () => segar("/imms/sinkron", "/imms/nomenklatur", "/imms/inventaris");

export async function simpanSheetNomenklatur(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const { idSheet, KUNCI_SHEET, sinkronNomenklatur } = await import("@/lib/nomenklatur-sheet");
  const url = teks(f, "url", 300), kode = idSheet(url);
  if (url && !kode) throw new Error("Tautan harus berupa https://docs.google.com/spreadsheets/d/…");
  const { simpanPengaturan } = await import("@/lib/pengaturan");
  await simpanPengaturan(KUNCI_SHEET.tautan, kode ? `https://docs.google.com/spreadsheets/d/${kode}/edit` : null, s.user.email ?? null);
  await audit("nomenklatur.tautan", { email: s.user.email, detail: kode ? "Spreadsheet disambungkan" : "Spreadsheet dilepas" });
  const st = kode ? await sinkronNomenklatur(s.user.email ?? null) : null;
  segarNomenklatur();
  if (st) return (await import("@/lib/hasil-sinkron")).kabarSheet(st, "Tautan tersimpan");
}); }

export async function sinkronNomenklaturSekarang(): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiImms("Admin");
  const { sinkronNomenklatur } = await import("@/lib/nomenklatur-sheet");
  const st = await sinkronNomenklatur(s.user.email ?? "admin");
  if (!st) throw new Error("Tautan Spreadsheet belum diisi.");
  segarNomenklatur();
  return (await import("@/lib/hasil-sinkron")).kabarSheet(st);
}); }
