/** Alias ruangan SIMGPS → unit kerja STARS. Seed = SARAN (SUGGESTED), wajib diverifikasi teknisi elektromedis. */
import { prisma } from "@/lib/prisma";
import { normRuangan, teks } from "./normalize";

/** Draf dari pemetaan 2 Des 2026. "Ponek; IGD PONEK LT 1; LAKTASI LT 2" sengaja TIDAK ada (ambigu → UNMAPPED). */
export const SEED_ALIAS: Record<string, string[]> = {
  ELEKTROMEDIK: ["WORKSHOP ELEKTROMEDIK LT 4", "WORKSHOP ELEKTROMEDIK", "Workshop Elektromedik"],
  AMBULANS: ["AMBULANS HIACE LT 1"],
  "HCU-ICU": ["ICU", "HCU-ICU GUDANG ALAT LT 3", "HCU-ICU LEMARI ALAT LT 3", "HCU-ICU PERAWATAN LT 3", "HCU-ICU TROLLEY EMERGENCY LT 3", "HCU-ICU HAMILTON LT 3", "HCU-ICU NURSE STATION LT 3"],
  RADIOLOGI: ["RADIOLOGI PEMERIKSAAN LT 1", "Radiologi"],
  OK: ["OK", "BEDAH PEMULIHAN (RR) LT 2", "BEDAH GUDANG LT 2", "BEDAH OK (TEATHER) LT 2", "BEDAH PERSIAPAN LT 2", "BEDAH TROLLEY EMERGENCY LT 2", "BEDAH ANASTESI VENTILATOR LT 2"],
  KEBIDANAN: ["Kebidanan", "KEBIDANAN NURSE STATION LT 2", "KEBIDANAN VK LT 2", "KEBIDANAN LEMARI ALAT LT 2"],
  PERINA: ["Perina", "PERINA LEMARI ALAT LT 2", "PERINA LEVEL II (NICU) LT 2", "PERINA LEVEL I LT 2", "PERINA NURSE STATION LT 2", "PERINA INFANT WARMER LT 2"],
  LAB: ["Lab", "LAB IMUNOLOGI LT 2", "LAB TB MDR LT 2", "LAB FREEZER LT 2", "LAB ADMINISTRASI LT 2", "LAB KIMIA KLINIK LT 2", "IMUNOLOGI"],
  GIZI: ["Gizi", "GIZI LT 1"],
  "GUDANG FARMASI": ["Gudang Farmasi", "FARMASI GUDANG LT 4"],
  FARMASI: ["Farmasi", "FARMASI ASEPTIC DISPENSING LT 3"],
  CSSD: ["CSSD BERSIH LT 2"],
  IGD: ["IGD", "IGD PERAWATAN LT 1", "IGD NURSE STATION LT 1", "IGD LEMARI ALAT LT 1", "IGD ISOLASI COVID-19 LT 1", "IGD IMTMEDICAL BELLAVISTA 1000 LT 1", "NURSE STATION IGD"],
  "GUDANG ALAT KESEHATAN": ["GUDANG ALAT KESEHATAN"],
  FISIOTERAPI: ["FISIOTERAPI LT 1"],
  "POLI GIGI": ["POLI GIGI LT 1"],
  "POLI OBGYN": ["Poli Obgyn", "RAJAL POLI OBGYN 1 LT 1", "RAJAL POLI OBGYN 2 LT 1", "POLI OBGYN NURSE STATION LT 1"],
  RAJAL: ["RAJAL POLI MCU LT 1", "RAJAL POLI ANAK LT 1", "RAJAL POLI PENYAKIT DALAM LT 1", "RAJAL POLI BEDAH LT 1", "RAJAL NURSE STATION LT 1", "Poli Anak", "POLI ANAK NURSE STATION LT 1", "POLI TB NURSE STATION LT 1"],
  "RANAP ISO": ["RANAP NURSE ISO STATION LT 3"],
  RANAP: ["RANAP LEMARI ALAT LT 3", "RANAP NURSE STATION LT 3"],
};

/** Buat alias seed yang belum ada (tidak menimpa alias yang sudah ada/diverifikasi). Idempoten. */
export async function pastikanSeedAlias() {
  const ada = new Set((await prisma.simgpsRoomAlias.findMany({ select: { rawName: true } })).map((a) => a.rawName));
  const unit = new Map((await prisma.unitKerja.findMany({ select: { id: true, nama: true } })).map((u) => [u.nama, u.id]));
  const baru = Object.entries(SEED_ALIAS).flatMap(([u, daftar]) => daftar.filter((r) => !ada.has(r)).map((rawName) => ({ rawName, normalizedName: normRuangan(rawName), unitKerjaId: unit.get(u) ?? null, saranUnit: u, status: "SUGGESTED" })));
  if (baru.length) await prisma.simgpsRoomAlias.createMany({ data: baru });
  return baru.length;
}

export type PetaRuangan = { get(raw: string | null): { unitKerjaId: number | null; status: string } | null };

/** Muat alias; ruangan baru otomatis dibuat UNMAPPED dengan unit sementara TIDAK ADA. */
export async function muatPetaRuangan(namaRuangan: (string | null)[], tulis: boolean): Promise<{ peta: PetaRuangan; baru: string[] }> {
  const semua = await prisma.simgpsRoomAlias.findMany();
  const perRaw = new Map(semua.map((a) => [a.rawName, a]));
  const tidakAda = (await prisma.unitKerja.findUnique({ where: { nama: "TIDAK ADA" }, select: { id: true } }))?.id ?? null;
  const baru: string[] = [];
  for (const n of new Set(namaRuangan.map((x) => teks(x)).filter((x): x is string => !!x))) {
    if (perRaw.has(n)) continue;
    baru.push(n);
    const a = { id: 0, rawName: n, normalizedName: normRuangan(n), unitKerjaId: tidakAda, saranUnit: null, status: "UNMAPPED", diubahOleh: null, createdAt: new Date(), updatedAt: new Date() };
    if (tulis) Object.assign(a, await prisma.simgpsRoomAlias.create({ data: { rawName: n, normalizedName: a.normalizedName, unitKerjaId: tidakAda, status: "UNMAPPED" } }));
    perRaw.set(n, a);
  }
  return { peta: { get: (raw) => { const t = teks(raw); const a = t ? perRaw.get(t) : null; return a ? { unitKerjaId: a.unitKerjaId, status: a.status } : null; } }, baru };
}
