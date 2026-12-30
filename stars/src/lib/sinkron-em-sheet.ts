/**
 * F02: koreksi skor F/A/M dari Google Sheets "Lembar Validasi Nilai EM" → EMAS (searah).
 *  • Hanya baris Keputusan "Ubah" dengan koreksi yang mengubah skor. "Setuju" tidak mengubah apa pun.
 *  • Skor yang tidak dikoreksi mengikuti EMAS, bukan kolom F/A/M di sheet (bisa sudah usang). Kolom itu hanya dipakai bila EMAS belum punya skor.
 *  • Sinkron TIDAK memvalidasi: baris riwayat baru tetap menunggu kepala instalasi di halaman Nilai EM.
 *  • Alat yang sudah divalidasi hanya boleh ditimpa sampai tanggal EM_SHEET_TIMPA_SAMPAI (YYYY-MM-DD, WIB). Riwayat lama tidak dihapus.
 */
import { audit } from "./audit";
import { ambilNilai, cariKolom, sidik, type AmbilNilai } from "./google-sheet";
import { perbaruiEm } from "./imms";
import { idSheet } from "./nomenklatur-sheet";
import { kunciNama } from "./padanan-nomenklatur";
import { bacaPengaturan } from "./pengaturan";
import { prisma } from "./prisma";

export const KUNCI_EM_SHEET = "em_sheet";
export const SEBAB_SHEET = "Sinkron Google Sheets";
export const CRON_EM_BAWAAN = "0 0 * * *"; // 00.00 WIB

const KOLOM = { nama: "Jenis alat", unit: "Unit", f: "F", a: "A", m: "M", kf: "Koreksi F", ka: "Koreksi A", km: "Koreksi M", putusan: "Keputusan" } as const;
const BATAS = { f: [2, 10], a: [1, 5], m: [1, 5] } as const;
type Skor = "f" | "a" | "m";
const SKOR = ["f", "a", "m"] as const;
/** `f`/`a`/`m` null = tidak dikoreksi. `dasar` = skor di sheet, cadangan bila EMAS belum punya skor itu. */
export type KoreksiEm = { nama: string; unit: number | null; dasar: Record<Skor, number | null> } & Record<Skor, number | null>;
const sahSkor = (k: Skor, n: number) => Number.isInteger(n) && n >= BATAS[k][0] && n <= BATAS[k][1];

export function bacaLembarEm(isi: string[][]): { koreksi: KoreksiEm[]; setuju: number; kosong: number; peringatan: string[] } {
  const { mulai, letak } = cariKolom(isi, KOLOM);
  const koreksi: KoreksiEm[] = [], peringatan: string[] = [], hitung = new Map<string, number>();
  const nama = (b: string[]) => (b[letak.nama] ?? "").trim();
  for (const b of isi.slice(mulai)) if (nama(b)) hitung.set(kunciNama(nama(b)), (hitung.get(kunciNama(nama(b))) ?? 0) + 1);
  let setuju = 0, kosong = 0;
  isi.slice(mulai).forEach((b, i) => {
    const n = nama(b), no = mulai + i + 1, v = (k: keyof typeof KOLOM) => (b[letak[k]] ?? "").trim();
    if (!n) return;
    const putusan = v("putusan").toLowerCase();
    if (!putusan) { kosong++; return; }
    if (putusan === "setuju") { setuju++; return; }
    if (putusan !== "ubah") { peringatan.push(`Baris ${no} "${n}": Keputusan "${v("putusan")}" tidak dikenal, dilewati.`); return; }
    if (hitung.get(kunciNama(n))! > 1) { peringatan.push(`Baris ${no} "${n}": nama ganda di sheet, dilewati.`); return; }
    if (!v("kf") && !v("ka") && !v("km")) { peringatan.push(`Baris ${no} "${n}": Keputusan Ubah tanpa koreksi, dilewati.`); return; }
    const angka = (x: string) => (x ? Number(x) : null);
    const skor = { f: angka(v("kf")), a: angka(v("ka")), m: angka(v("km")) };
    const salah = SKOR.filter((k) => skor[k] !== null && !sahSkor(k, skor[k]));
    if (salah.length) { peringatan.push(`Baris ${no} "${n}": ${salah.map((k) => `${k.toUpperCase()} harus ${BATAS[k].join("–")}`).join(", ")}. Dilewati.`); return; }
    const unit = Number(v("unit"));
    const dasar = Object.fromEntries(SKOR.map((k) => { const x = angka(v(k)); return [k, x !== null && sahSkor(k, x) ? x : null]; })) as Record<Skor, number | null>;
    koreksi.push({ nama: n, unit: v("unit") && Number.isInteger(unit) ? unit : null, dasar, ...skor });
  });
  return { koreksi, setuju, kosong, peringatan };
}

/** Izin menimpa nilai tervalidasi masih berlaku? Kosong atau salah tulis = tidak. */
export function bolehTimpa(kini = new Date(), sampai = process.env.EM_SHEET_TIMPA_SAMPAI ?? ""): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sampai)) return false;
  return new Date(kini.getTime() + 7 * 3_600_000).toISOString().slice(0, 10) <= sampai;
}

export async function rencanaEm(ambil: AmbilNilai = ambilNilai, kini = new Date()) {
  const id = idSheet((await bacaPengaturan(KUNCI_EM_SHEET)) ?? "");
  if (!id) throw new Error("Tautan Lembar Validasi Nilai EM belum diisi.");
  const { koreksi, setuju, kosong, peringatan } = bacaLembarEm(await ambil(id, "Validasi!A1:R1000"));
  const alat = await prisma.alat.findMany({ where: { aktif: true, jenis: "Medik" }, orderBy: { id: "asc" }, select: { id: true, kode: true, nama: true, emFungsi: true, emRisiko: true, emPemeliharaan: true, riwayatEm: { orderBy: [{ waktu: "desc" }, { id: "desc" }], take: 1, select: { id: true, divalidasiPada: true, fungsi: true, aplikasi: true, pemeliharaan: true } } } });
  const perNama = new Map<string, typeof alat>();
  for (const x of alat) { const k = kunciNama(x.nama); perNama.set(k, [...(perNama.get(k) ?? []), x]); }
  const izin = bolehTimpa(kini);
  const ubah: { id: number; kode: string; nama: string; dari: string; lama: { emFungsi: number | null; emRisiko: number | null; emPemeliharaan: number | null }; f: number; a: number; m: number; tervalidasi: boolean; riwayat: number | null }[] = [];
  let terkunci = 0;
  for (const k of koreksi) {
    const cocok = perNama.get(kunciNama(k.nama)) ?? [];
    if (!cocok.length) { peringatan.push(`"${k.nama}": tidak ada alat aktif dengan nama ini di EMAS.`); continue; }
    if (k.unit != null && k.unit !== cocok.length) peringatan.push(`"${k.nama}": sheet mencatat ${k.unit} unit, EMAS ${cocok.length} unit.`);
    for (const x of cocok) {
      const f = k.f ?? x.emFungsi ?? k.dasar.f, a = k.a ?? x.emRisiko ?? k.dasar.a, m = k.m ?? x.emPemeliharaan ?? k.dasar.m, r = x.riwayatEm[0];
      if (f === null || a === null || m === null) { peringatan.push(`"${k.nama}" (${x.kode}): skor F, A, M belum lengkap di EMAS dan sheet, dilewati.`); continue; }
      // Skor sama tetapi riwayat terakhir berbeda = penerapan sebelumnya terputus, jadi alat ini diulang.
      if (x.emFungsi === f && x.emRisiko === a && x.emPemeliharaan === m && r?.fungsi === f && r.aplikasi === a && r.pemeliharaan === m) continue;
      const tervalidasi = Boolean(r?.divalidasiPada);
      if (tervalidasi && !izin) { terkunci++; continue; }
      ubah.push({ id: x.id, kode: x.kode, nama: x.nama, dari: `F${x.emFungsi ?? "-"} A${x.emRisiko ?? "-"} M${x.emPemeliharaan ?? "-"}`, lama: { emFungsi: x.emFungsi, emRisiko: x.emRisiko, emPemeliharaan: x.emPemeliharaan }, f, a, m, tervalidasi, riwayat: r?.id ?? null });
    }
  }
  if (terkunci) peringatan.push(`${terkunci} alat sudah divalidasi dan tidak ditimpa (izin menimpa tidak aktif atau sudah berakhir).`);
  return { ubah, setuju, kosong, peringatan, sidik: sidik(ubah) };
}

/**
 * Kunci di database, bukan di memori: jadwal malam dan tombol Terapkan dimuat di bundel Next.js yang berbeda,
 * jadi variabel modul tidak saling terlihat. Kunci yang tertinggal (server mati di tengah sinkron) dianggap basi setelah 30 menit.
 */
const KUNCI_BERJALAN = "em_sheet_berjalan", BASI_MS = 30 * 60_000;
async function kunciSinkron() {
  await prisma.pengaturan.deleteMany({ where: { kunci: KUNCI_BERJALAN, updatedAt: { lt: new Date(Date.now() - BASI_MS) } } });
  try { await prisma.pengaturan.create({ data: { kunci: KUNCI_BERJALAN, nilai: new Date().toISOString() } }); } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new Error("Sinkron nilai EM sedang berjalan.");
    throw e;
  }
}

/** `sidikPratinjau` null hanya untuk jadwal otomatis. */
export async function terapkanEm(oleh: string | null, sidikPratinjau: string | null, ambil: AmbilNilai = ambilNilai): Promise<number> {
  await kunciSinkron();
  try {
    const r = await rencanaEm(ambil);
    if (sidikPratinjau !== null && r.sidik !== sidikPratinjau) throw new Error("Sheet atau data EMAS berubah sejak pratinjau. Periksa ulang dulu.");
    let n = 0;
    try {
      for (const u of r.ubah) {
        await prisma.alat.update({ where: { id: u.id }, data: { emFungsi: u.f, emRisiko: u.a, emPemeliharaan: u.m } });
        try { await perbaruiEm(u.id, SEBAB_SHEET, oleh ?? "Sinkron Google Sheets"); } catch (e) {
          // Skor dikembalikan dan riwayat yang baru dibuat sinkron ini dihapus, agar alat ini terpilih lagi pada sinkron berikutnya
          // dan riwayat terakhirnya tetap sesuai skor alat (status tervalidasinya pun tetap yang lama).
          await prisma.$transaction([
            prisma.riwayatEm.deleteMany({ where: { alatId: u.id, sebab: SEBAB_SHEET, id: { gt: u.riwayat ?? 0 } } }),
            prisma.alat.update({ where: { id: u.id }, data: u.lama }),
          ]).catch(() => console.error("[em-sheet] skor dan riwayat tidak dapat dikembalikan:", u.kode));
          throw e;
        }
        n++;
      }
    } finally {
      if (n) await audit("IMMS: sinkron nilai EM", { email: oleh, objek: `${n} dari ${r.ubah.length} alat`, detail: `${r.ubah.slice(0, n).filter((u) => u.tervalidasi).length} sebelumnya tervalidasi; ${r.ubah.slice(0, Math.min(n, 20)).map((u) => `${u.kode} ${u.dari} → F${u.f} A${u.a} M${u.m}`).join(", ")}${n > 20 ? ", …" : ""}` });
    }
    return n;
  } finally { await prisma.pengaturan.deleteMany({ where: { kunci: KUNCI_BERJALAN } }); }
}
