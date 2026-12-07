/**
 * Tahap 2 — kirim alat STARS ke ASPAK per batch.
 *  - Hanya jalan bila ASPAK_TULIS_AKTIF=true; maksimal ASPAK_BATCH_MAKS alat per batch.
 *  - Setiap alat diperiksa dulu (periksaAlat). Satu saja yang bermasalah → seluruh batch ditolak sebelum login.
 *  - Per alat: baca unit ruang + daftar unit jenis alat itu di ruang (cek nomor seri ganda & kode KFA) → POST /nualatrs/add →
 *    baca ulang daftar untuk memastikan nomor seri muncul. Kiriman gagal pertama menghentikan batch.
 *  - Semua hasil dicatat di AspakKirim. Data alat STARS tidak diubah.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { kunciSeri } from "@/lib/alat-ganda";
import { AspakClient, AspakDilarang, batasBatchAspak, tulisAspakAktif } from "./client";
import { bacaAuthoring, bacaPohonRuang, bacaUnitRuang } from "./parse";
import { bentukIsian, fieldIsian, isianDariAlat, periksaAlat, type AlatKirim } from "./tulis";

export const PILIH_ALAT = {
  id: true, kode: true, nama: true, merek: true, model: true, nomorSeri: true, tahunPerolehan: true, hargaPerolehan: true, kondisi: true,
  statusOperasi: true, pendanaan: true, distributor: true, aktif: true, kodeAspak: true, ruanganId: true,
  ruangan: { select: { nama: true } }, unitKerja: { select: { nama: true } },
} satisfies Prisma.AlatSelect;
export type AlatRencana = Prisma.AlatGetPayload<{ select: typeof PILIH_ALAT }>;
export type Pilihan = { produk: number | null; daya: number | null };
export type Rencana = {
  alat: AlatRencana; masalah: string[];
  ruang: { idKategori: number; idRuangan: number | null; nama: string; aktif: boolean } | null;
  jenis: { idAlat: number; namaAlat: string } | null;
  pilihan?: Pilihan;
};

/** Alat yang sudah berpasangan dengan baris ASPAK (cocok / perlu cek). */
export async function alatTerpasang() {
  const t = await prisma.aspakAlat.findMany({ where: { status: { in: ["COCOK", "PERLU_CEK"] }, alatId: { not: null } }, select: { alatId: true } });
  return new Set(t.map((x) => x.alatId!));
}

/** Rencana kiriman: data alat + padanan + daftar masalah. pilihan (produk/daya) diisi saat pratinjau/kirim. */
export async function rencanaKirim(alatIds: number[], pilihan?: Map<number, Pilihan>): Promise<Rencana[]> {
  if (!alatIds.length) return [];
  const alat = await prisma.alat.findMany({ where: { id: { in: alatIds } }, select: PILIH_ALAT, orderBy: [{ nama: "asc" }, { kode: "asc" }] });
  const ruanganIds = [...new Set(alat.map((a) => a.ruanganId).filter((x): x is number => x != null))];
  const kode = [...new Set(alat.map((a) => a.kodeAspak).filter((x): x is string => !!x))];
  const [petaRuang, petaJenis, semuaSn, snAspak, terkirim, terpasang] = await Promise.all([
    prisma.aspakPetaRuang.findMany({ where: { ruanganId: { in: ruanganIds } } }),
    prisma.aspakPetaJenis.findMany({ where: { kodeAspak: { in: kode } } }),
    prisma.alat.findMany({ where: { nomorSeri: { not: null } }, select: { nomorSeri: true } }),
    prisma.aspakAlat.findMany({ where: { nomorSeri: { not: null } }, select: { nomorSeri: true } }),
    prisma.aspakKirim.findMany({ where: { alatId: { in: alatIds }, status: "TERKIRIM" }, select: { alatId: true } }),
    alatTerpasang(),
  ]);
  const ref = new Map((await prisma.aspakRuangRef.findMany({ where: { idKategori: { in: petaRuang.map((p) => p.idKategori) } } })).map((r) => [r.idKategori, r]));
  const pr = new Map(petaRuang.map((p) => [p.ruanganId, p]));
  const pj = new Map(petaJenis.map((p) => [p.kodeAspak, p]));
  const hitungSn = new Map<string, number>();
  for (const x of semuaSn) { const k = kunciSeri(x.nomorSeri); if (k) hitungSn.set(k, (hitungSn.get(k) ?? 0) + 1); }
  const diAspak = new Set(snAspak.map((x) => kunciSeri(x.nomorSeri)).filter(Boolean));
  const sudah = new Set(terkirim.map((t) => t.alatId));
  return alat.map((a) => {
    const p = a.ruanganId != null ? pr.get(a.ruanganId) : undefined;
    const r = p ? ref.get(p.idKategori) : undefined;
    const ruang = p ? { idKategori: p.idKategori, idRuangan: p.idRuangan, nama: r?.nama ?? `ruang ASPAK ${p.idKategori}`, aktif: r?.aktif ?? true } : null;
    const j = a.kodeAspak ? pj.get(a.kodeAspak) : undefined;
    const ks = kunciSeri(a.nomorSeri);
    const pil = pilihan?.get(a.id);
    const masalah = periksaAlat(a as AlatKirim, {
      ruang, jenis: j ?? null, snGandaStars: !!ks && (hitungSn.get(ks) ?? 0) > 1, snDiAspak: !!ks && diAspak.has(ks),
      sudahTerkirim: sudah.has(a.id), ...(pilihan ? { produk: pil?.produk ?? null, daya: pil?.daya ?? null } : {}),
    });
    if (terpasang.has(a.id)) masalah.unshift("sudah berpasangan dengan alat di ASPAK");
    if (!a.ruanganId) masalah.unshift("alat belum punya ruangan di STARS");
    return { alat: a, masalah, ruang, jenis: j ? { idAlat: j.idAlat, namaAlat: j.namaAlat } : null, pilihan: pil };
  });
}

/** Simpan pohon ruang ASPAK (dipanggil saat baca ulang). */
export async function simpanPohonRuang(html: string) {
  const pohon = bacaPohonRuang(html);
  if (!pohon.length) return 0;
  await prisma.$transaction(pohon.map((r) => prisma.aspakRuangRef.upsert({ where: { idKategori: r.idKategori }, create: r, update: r })));
  return pohon.length;
}

/** Saran ruang ASPAK untuk satu ruangan STARS: dari pasangan alat yang sudah cocok + kesamaan nama. */
export async function saranRuang(ruanganId: number, namaRuangan: string) {
  const alat = await prisma.alat.findMany({ where: { ruanganId }, select: { id: true } });
  const baris = await prisma.aspakAlat.findMany({ where: { alatId: { in: alat.map((a) => a.id) }, status: { in: ["COCOK", "PERLU_CEK"] } }, select: { jenisId: true } });
  const n = new Map<number, number>();
  for (const b of baris) { const id = Number(b.jenisId?.split("-")[1]); if (id) n.set(id, (n.get(id) ?? 0) + 1); }
  const sama = await prisma.aspakRuangRef.findMany({ where: { nama: namaRuangan.trim() } });
  for (const s of sama) n.set(s.idKategori, (n.get(s.idKategori) ?? 0) + 100);
  return [...n].sort((a, b) => b[1] - a[1]).map(([idKategori, bukti]) => ({ idKategori, bukti: bukti >= 100 ? `nama sama${bukti > 100 ? ` + ${bukti - 100} pasangan` : ""}` : `${bukti} pasangan` }));
}

/** Saran jenis alat ASPAK untuk satu kode ASPAK STARS: dari pasangan alat yang sudah cocok (kode sama). */
export async function saranJenis(kodeAspak: string[]) {
  if (!kodeAspak.length) return new Map<string, { idAlat: number; nama: string; bukti: number }[]>();
  const alat = await prisma.alat.findMany({ where: { kodeAspak: { in: kodeAspak } }, select: { id: true, kodeAspak: true } });
  const kodeAlat = new Map(alat.map((a) => [a.id, a.kodeAspak!]));
  const baris = await prisma.aspakAlat.findMany({ where: { alatId: { in: alat.map((a) => a.id) }, status: "COCOK" }, select: { alatId: true, jenisId: true, nama: true } });
  const out = new Map<string, Map<number, { idAlat: number; nama: string; bukti: number }>>();
  for (const b of baris) {
    const k = kodeAlat.get(b.alatId!)!, id = Number(b.jenisId?.split("-")[0]);
    if (!id) continue;
    const m = out.get(k) ?? new Map(); out.set(k, m);
    const x = m.get(id) ?? { idAlat: id, nama: b.nama, bukti: 0 }; x.bukti++; m.set(id, x);
  }
  return new Map([...out].map(([k, m]) => [k, [...m.values()].sort((a, b) => b.bukti - a.bukti)]));
}

/** Semua jenis alat ASPAK yang dikenal dari Rincian (id → nama), untuk pilihan padanan. */
export async function jenisDikenal() {
  const b = await prisma.aspakAlat.findMany({ select: { jenisId: true, nama: true }, distinct: ["jenisId"] });
  const m = new Map<number, string>();
  for (const x of b) { const id = Number(x.jenisId?.split("-")[0]); if (id && !m.has(id)) m.set(id, x.nama); }
  return [...m].map(([idAlat, nama]) => ({ idAlat, nama })).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

export type HasilKirim = { alatId: number; kode: string; status: "TERKIRIM" | "GAGAL" | "DILEWATI"; pesan: string };
let berjalan = false;

export async function kirimKeAspak(o: { alatIds: number[]; pilihan: Map<number, Pilihan>; oleh: string; log?: (s: string) => void }): Promise<HasilKirim[]> {
  if (!tulisAspakAktif()) throw new AspakDilarang("Penulisan ASPAK nonaktif (ASPAK_TULIS_AKTIF bukan true di .env server).");
  const batas = batasBatchAspak();
  const ids = [...new Set(o.alatIds)];
  if (!ids.length) throw new Error("Belum ada alat yang dipilih.");
  if (ids.length > batas) throw new Error(`Maksimal ${batas} alat per batch (ASPAK_BATCH_MAKS). Anda memilih ${ids.length}.`);
  if (berjalan) throw new Error("Kiriman ASPAK lain sedang berjalan.");
  berjalan = true;
  const log = o.log ?? (() => {});
  const hasil: HasilKirim[] = [];
  try {
    const rencana = await rencanaKirim(ids, o.pilihan);
    if (rencana.length !== ids.length) throw new Error("Sebagian alat tidak ditemukan di STARS.");
    const salah = rencana.filter((r) => r.masalah.length);
    if (salah.length) throw new Error(`Batch ditolak — ${salah.length} alat belum siap: ${salah.slice(0, 3).map((r) => `${r.alat.kode} (${r.masalah[0]})`).join("; ")}.`);

    const k = AspakClient.dariEnv(log, { batas });
    const unitRuang = new Map<number, { idRuangan: number; label: string }[]>();
    const catat = async (r: Rencana, idRuangan: number | null, isian: Record<string, string>, status: HasilKirim["status"], pesan: string) => {
      hasil.push({ alatId: r.alat.id, kode: r.alat.kode, status, pesan });
      await prisma.aspakKirim.create({ data: { alatId: r.alat.id, kodeAlat: r.alat.kode, idKategori: r.ruang!.idKategori, idRuangan, idAlat: r.jenis!.idAlat, nomorSeri: r.alat.nomorSeri, isian: JSON.stringify(isian), status, pesan: pesan.slice(0, 500), oleh: o.oleh } });
      log(`${r.alat.kode}: ${status} — ${pesan}`);
    };
    try {
      await k.login();
      for (const r of rencana) {
        const idKat = r.ruang!.idKategori, idAlat = r.jenis!.idAlat;
        let idRuangan: number | null = null;
        try {
          if (!unitRuang.has(idKat)) unitRuang.set(idKat, bacaUnitRuang(await k.halamanRuang(idKat), idKat));
          const unit = unitRuang.get(idKat)!;
          idRuangan = r.ruang!.idRuangan && unit.some((u) => u.idRuangan === r.ruang!.idRuangan) ? r.ruang!.idRuangan : unit.length === 1 ? unit[0].idRuangan : null;
          if (!idRuangan) { await catat(r, null, {}, "GAGAL", unit.length ? `ruang ASPAK ${idKat} punya ${unit.length} unit ruang (${unit.map((u) => u.idRuangan).join(", ")}) — tetapkan unit ruang di padanan` : `unit ruang ASPAK ${idKat} tidak terbaca`); break; }
          let pra: { nomorSeri: string[]; kfa: string | null } = { nomorSeri: [], kfa: null };
          try { pra = bacaAuthoring(await k.authoring(idKat, idAlat, idRuangan)); } catch (e) { log(`daftar unit ${idAlat} di ${idKat} tidak terbaca: ${(e as Error).message}`); }
          const ks = kunciSeri(r.alat.nomorSeri);
          const isian = isianDariAlat(r.alat as AlatKirim, { idRs: k.idRs!, idKategori: idKat, idRuangan, idAlat, kfa: pra.kfa, produk: r.pilihan!.produk!, daya: r.pilihan!.daya! });
          const rekam = Object.fromEntries(fieldIsian(isian).filter(([, v]) => v !== ""));
          if (pra.nomorSeri.some((s) => kunciSeri(s) === ks)) { await catat(r, idRuangan, rekam, "DILEWATI", "nomor seri sudah ada di ruang ASPAK itu"); continue; }
          const j = await k.tambahAlat(bentukIsian(isian), idKat);
          if (!j.ok) { await catat(r, idRuangan, rekam, "GAGAL", j.pesan); break; }
          let terlihat = true;
          try { terlihat = bacaAuthoring(await k.authoring(idKat, idAlat, idRuangan)).nomorSeri.some((s) => kunciSeri(s) === ks); } catch { /* cek ulang opsional */ }
          await catat(r, idRuangan, rekam, "TERKIRIM", `${j.pesan}${j.jumlah != null ? `; jumlah jenis ini di ruang: ${j.jumlah}` : ""}${terlihat ? "" : "; belum terlihat di daftar ruang — cek di ASPAK"}`);
        } catch (e) {
          await catat(r, idRuangan, {}, "GAGAL", (e as Error).message);
          break;
        }
      }
    } finally { await k.logout(); }
    return hasil;
  } finally { berjalan = false; }
}
