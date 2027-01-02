/**
 * Konfirmasi pekerjaan & pengingat lewat email dan WhatsApp (server saja). Dipanggil berkala bersama notif-kirim.
 *
 * Peristiwa (masing-masing dikirim SEKALI, dicatat di Pengaturan "notif_kerja_terkirim"):
 *  - tugas    : WO ditugaskan ke teknisi                      -> teknisi
 *  - selesai  : WO selesai                                      -> pengguna unit alat + pelapor (kontak WA/email di laporan)
 *  - usulan   : usulan suku cadang/pihak ke-3 disetujui/ditolak -> teknisi
 *  - besok/hari ini : WO terbuka yang dijadwalkan besok / hari ini -> teknisi, atau Admin bila belum ada teknisi; + pengguna unit alat
 *  - terlambat: WO terbuka lewat 1 hari dari jadwal             -> teknisi / Admin
 *  - jadwal   : jadwal inspeksi/pemeliharaan EMAS jatuh tempo <= 7 hari dan belum ada WO -> teknisi (naskah F03)
 *  - kalibrasi: berakhir <= 30 hari / sudah kedaluwarsa         -> Admin + pengguna unit alat
 * Pesan per penerima digabung menjadi satu email dan satu WA per putaran (hemat, dan aman dari dianggap spam).
 * Pengingat hanya dikirim pukul 07.00-20.00 WIB. Putaran pertama hanya mencatat peristiwa yang sudah ada (tidak mengirim riwayat lama).
 */
import { prisma } from "./prisma";
import { emailSiap, kirimEmail } from "./email";
import { bacaPengaturan, simpanPengaturan } from "./pengaturan";
import { bacaPref, kirimWa, waSiap } from "./notif-kirim";
import { normalWa } from "./wa";
import { alamatEmasPublik, normalAlamat } from "./alamat";

const SIMPAN = "notif_kerja_terkirim";
const HARI = 86_400_000;
const WIB = 7 * 3_600_000;
const ADMIN = ["Admin", "Super Admin"];

/** Tanggal WIB (YYYY-MM-DD) dan jam WIB dari sebuah waktu. */
export const tglWib = (d: Date) => new Date(d.getTime() + WIB).toISOString().slice(0, 10);
export const jamWib = (d: Date) => new Date(d.getTime() + WIB).getUTCHours();
const pukul = (d: Date) => new Date(d.getTime() + WIB).toISOString().slice(11, 16);
const tglId = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long" });
export const bolehIngatkan = (kini: Date) => jamWib(kini) >= 7 && jamWib(kini) < 20;

type Penerima = { kunci: string; nama: string; email: string | null; wa: string | null };
type Baris = { judul: string; isi: string };
/** Kumpulan pesan per penerima; satu peristiwa bisa menuju beberapa penerima. */
export class Kotak {
  private m = new Map<string, { p: Penerima; baris: Baris[] }>();
  tambah(p: Penerima, b: Baris) {
    const x = this.m.get(p.kunci) ?? { p, baris: [] };
    if (!x.baris.some((y) => y.judul === b.judul && y.isi === b.isi)) x.baris.push(b);
    this.m.set(p.kunci, x);
  }
  get isi() { return [...this.m.values()]; }
}

/** Kelompokkan baris per judul: "*Judul*\n• isi\n• isi". */
export function susunPesan(baris: Baris[]): string {
  const g = new Map<string, string[]>();
  for (const b of baris) g.set(b.judul, [...(g.get(b.judul) ?? []), b.isi]);
  return [...g].map(([j, isi]) => `*${j}*\n${isi.slice(0, 20).map((x) => `• ${x}`).join("\n")}${isi.length > 20 ? `\n• … dan ${isi.length - 20} lainnya` : ""}`).join("\n\n");
}

const aman = (s: string) => s.replace(/[<>&"]/g, "");
const namaAlat = (w: { alat: { nama: string; kode: string } | null; deskripsi: string }) => (w.alat ? `${w.alat.nama} (${w.alat.kode})` : w.deskripsi.slice(0, 80));

let jalan = false;
export async function kirimNotifKerja(kini = new Date()): Promise<number> {
  if (jalan || (!emailSiap() && !waSiap())) return 0;
  jalan = true;
  try {
    const mentah = await bacaPengaturan(SIMPAN);
    const perdana = !mentah;
    let sudah: Record<string, string> = {};
    try { sudah = mentah ? JSON.parse(mentah) : {}; } catch { sudah = {}; }
    const hariIni = tglWib(kini), besok = tglWib(new Date(kini.getTime() + HARI));
    // Pesan pemeliharaan menunjuk EMAS (sejak 23 Des 2026); STARS hanya cadangan bila EMAS belum dikonfigurasi.
    const emas = alamatEmasPublik();
    const dasar = emas ? `${emas}/imms` : normalAlamat(process.env.STARS_URL_PUBLIK) ?? normalAlamat(process.env.AUTH_URL) ?? "";
    const aplikasi = emas ? "EMAS" : "STARS";
    const kotak = new Kotak();
    // Putaran pertama mencatat SEMUA peristiwa yang sudah ada (termasuk pengingat & kalibrasi) tanpa mengirim, berapa pun jamnya.
    const ingat = perdana || bolehIngatkan(kini);
    const baru: string[] = [];
    const catat = (k: string) => { if (sudah[k]) return false; sudah[k] = hariIni; baru.push(k); return true; };

    // --- penerima
    const pengguna = await prisma.pengguna.findMany({ where: { aktif: true, menunggu: false }, select: { id: true, nama: true, email: true, peran: true, role: true, unitKerjaId: true } });
    const pref = new Map(await Promise.all(pengguna.map(async (u) => [u.id, await bacaPref(u.id)] as const)));
    const keP = (u: (typeof pengguna)[number]): Penerima => ({ kunci: `u${u.id}`, nama: u.nama, email: pref.get(u.id)?.email ? u.email : null, wa: pref.get(u.id)?.wa ?? null });
    const admin = pengguna.filter((u) => ADMIN.includes(u.peran)).map(keP);
    const unit = (id: number | null | undefined) => (id ? pengguna.filter((u) => u.unitKerjaId === id && !ADMIN.includes(u.peran)).map(keP) : []);
    const orang = (id: number | null | undefined) => { const u = pengguna.find((x) => x.id === id); return u ? [keP(u)] : []; };

    // --- perintah kerja yang relevan
    const wo = await prisma.perintahKerja.findMany({
      where: { simgpsRecordId: null, OR: [
        { status: { in: ["Terbuka", "Dikerjakan"] } },
        { status: "Selesai", tanggalSelesai: { gte: new Date(kini.getTime() - 2 * HARI) } },
        { usulanPada: { gte: new Date(kini.getTime() - 3 * HARI) } },
      ] },
      select: { id: true, nomor: true, jenis: true, status: true, deskripsi: true, teknisiId: true, tanggalMulai: true, tindakan: true, usulanStatus: true, usulanCatatan: true, updatedAt: true,
        alat: { select: { nama: true, kode: true, unitKerjaId: true, unitKerja: { select: { nama: true } } } },
        permintaan: { select: { nomor: true, pelapor: true, kontak: true } } },
    });
    for (const w of wo) {
      const a = namaAlat(w), u = w.alat?.unitKerja?.nama ? ` · ${w.alat.unitKerja.nama}` : "";
      const jadwal = w.tanggalMulai ? `${tglId(w.tanggalMulai)} ${pukul(w.tanggalMulai)} WIB` : "belum dijadwalkan";
      if (w.teknisiId && !["Selesai", "Batal"].includes(w.status) && catat(`t:${w.id}:${w.teknisiId}`))
        for (const p of orang(w.teknisiId)) kotak.tambah(p, { judul: "Tugas baru untuk Anda", isi: `${w.nomor} ${w.jenis}: ${a}${u} — ${jadwal}` });
      if (w.status === "Selesai" && catat(`s:${w.id}`)) {
        const isi = `${w.nomor}: ${a}${u}${w.tindakan ? ` — ${w.tindakan.slice(0, 120)}` : ""}. Mohon konfirmasi alat sudah berfungsi${emas ? `: ${dasar}/penilaian` : dasar ? `: ${dasar}/imms/penilaian` : " di STARS"}`;
        for (const p of unit(w.alat?.unitKerjaId)) kotak.tambah(p, { judul: "Pekerjaan selesai", isi });
        const k = w.permintaan?.kontak?.trim();
        if (k) {
          const wa = normalWa(k), em = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) ? k : null;
          if (wa || em) kotak.tambah({ kunci: `pl:${wa ?? em}`, nama: w.permintaan!.pelapor, email: em, wa }, { judul: "Laporan kerusakan Anda sudah ditangani", isi: `${w.permintaan!.nomor}: ${a} selesai diperbaiki (${w.nomor}). Terima kasih telah melapor.` });
        }
      }
      if (w.usulanStatus && w.usulanStatus !== "Diajukan" && catat(`u:${w.id}:${w.usulanStatus}`))
        for (const p of orang(w.teknisiId)) kotak.tambah(p, { judul: `Usulan ${w.usulanStatus.toLowerCase()}`, isi: `${w.nomor}: ${a}${w.usulanCatatan ? ` — ${w.usulanCatatan.slice(0, 120)}` : ""}` });

      // pengingat jadwal (hanya WO terbuka yang punya jadwal)
      if (w.status !== "Terbuka" || !w.tanggalMulai || !ingat) continue;
      const tg = tglWib(w.tanggalMulai);
      const tujuan = [...(w.teknisiId ? orang(w.teknisiId) : admin), ...unit(w.alat?.unitKerjaId)];
      const baris = `${pukul(w.tanggalMulai)} ${a}${u} (${w.nomor})${w.deskripsi.includes("IPM") ? ` — ${w.deskripsi.split(":")[0].slice(0, 80)}` : ""}`;
      if (tg === besok && catat(`b:${w.id}`)) for (const p of tujuan) kotak.tambah(p, { judul: `Jadwal besok, ${tglId(w.tanggalMulai)}`, isi: baris });
      if (tg === hariIni && catat(`h:${w.id}`)) for (const p of tujuan) kotak.tambah(p, { judul: "Jadwal hari ini", isi: `${baris}. Mohon alat disiapkan / dapat diakses.` });
      if (w.tanggalMulai.getTime() < kini.getTime() - HARI && catat(`l:${w.id}`))
        for (const p of w.teknisiId ? orang(w.teknisiId) : admin) kotak.tambah(p, { judul: "Pekerjaan terlambat (belum dikerjakan)", isi: `${w.nomor}: ${a}${u} — jadwal ${tglId(w.tanggalMulai)}` });
    }

    // --- jadwal EMAS yang jatuh tempo dalam 7 hari (atau sudah lewat) dan belum dibuatkan perintah kerja
    if (ingat) {
      const { penerimaLaporan } = await import("./notif-laporan");
      const teknisi = pengguna.filter(penerimaLaporan).map(keP);
      const jadwal = await prisma.jadwalPreventif.findMany({
        where: { aktif: true, jenisKegiatan: { not: null }, berikutnya: { not: null, lte: new Date(kini.getTime() + 7 * HARI) }, alat: { aktif: true }, perintah: { none: { status: { in: ["Terbuka", "Dikerjakan"] } } } },
        orderBy: { berikutnya: "asc" }, select: { id: true, jenisKegiatan: true, berikutnya: true, alat: { select: { nama: true, kode: true, unitKerja: { select: { nama: true } } } } },
      });
      for (const j of jadwal) {
        if (!catat(`jt:${j.id}:${tglWib(j.berikutnya!)}`)) continue;
        const lewat = tglWib(j.berikutnya!) < hariIni;
        for (const p of teknisi) kotak.tambah(p, { judul: lewat ? "Jadwal alat sudah lewat jatuh tempo" : "Jadwal alat jatuh tempo dalam 7 hari", isi: `${j.jenisKegiatan === "Inspeksi" ? "Inspeksi" : "Pemeliharaan"} ${j.alat.nama} (${j.alat.kode}) · ${j.alat.unitKerja.nama} — ${tglId(j.berikutnya!)}` });
      }
    }

    // --- kalibrasi: catatan terbaru tiap alat aktif yang berakhir <= 30 hari
    if (ingat) {
      const kal = await prisma.kalibrasi.findMany({
        where: { berlakuSampai: { not: null, lte: new Date(kini.getTime() + 30 * HARI) }, alat: { aktif: true } },
        orderBy: [{ tanggal: "desc" }, { id: "desc" }],
        select: { id: true, alatId: true, berlakuSampai: true, alat: { select: { nama: true, kode: true, unitKerjaId: true, unitKerja: { select: { nama: true } } } } },
      });
      // abaikan alat yang sudah punya kalibrasi lebih baru dengan masa berlaku > 30 hari
      const lebihBaru = new Set((await prisma.kalibrasi.findMany({ where: { berlakuSampai: { gt: new Date(kini.getTime() + 30 * HARI) }, alatId: { in: [...new Set(kal.map((k) => k.alatId))] } }, select: { alatId: true } })).map((k) => k.alatId));
      const dilihat = new Set<number>();
      for (const k of kal) {
        if (dilihat.has(k.alatId) || lebihBaru.has(k.alatId)) continue;
        dilihat.add(k.alatId);
        const lewat = k.berlakuSampai!.getTime() < kini.getTime();
        if (!catat(`${lewat ? "kx" : "k30"}:${k.id}`)) continue;
        const isi = `${k.alat.nama} (${k.alat.kode}) · ${k.alat.unitKerja?.nama ?? "-"} — berlaku s.d. ${k.berlakuSampai!.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" })}`;
        const judul = lewat ? "Kalibrasi kedaluwarsa (alat tidak boleh dipakai sampai dikalibrasi)" : "Kalibrasi berakhir dalam 30 hari";
        for (const p of [...admin, ...unit(k.alat.unitKerjaId)]) kotak.tambah(p, { judul, isi });
      }
    }

    // bersihkan catatan > 90 hari, simpan dulu (agar tidak terkirim ganda bila pengiriman di bawah gagal di tengah)
    const batas = tglWib(new Date(kini.getTime() - 90 * HARI));
    for (const [k, v] of Object.entries(sudah)) if (v < batas) delete sudah[k];
    if (baru.length || perdana) await simpanPengaturan(SIMPAN, JSON.stringify(sudah), "sistem");
    if (perdana) return 0;

    let n = 0;
    for (const { p, baris } of kotak.isi) {
      const teks = susunPesan(baris);
      const kaki = `${dasar ? `\n\n${dasar}` : ""}\n\n${aplikasi} · RSUD Cipayung${p.kunci.startsWith("u") ? " — atur notifikasi di menu Akun Saya" : ""}`;
      if (p.email && emailSiap()) {
        const html = `<p>Halo ${aman(p.nama)},</p>${teks.split("\n\n").map((g) => { const [j, ...b] = g.split("\n"); return `<p><b>${aman(j.replace(/\*/g, ""))}</b></p><ul style="font-size:14px">${b.map((x) => `<li>${aman(x.replace(/^• /, ""))}</li>`).join("")}</ul>`; }).join("")}${dasar ? `<p><a href="${dasar}">Buka ${aplikasi}</a></p>` : ""}<p style="color:#64748b;font-size:12px">${aplikasi} · RSUD Cipayung</p>`;
        await kirimEmail(p.email, `${aplikasi}: ${baris[0].judul}${baris.length > 1 ? ` (+${baris.length - 1})` : ""}`, `Halo ${p.nama},\n\n${teks.replace(/\*/g, "")}${kaki}`, html)
          .then(() => n++).catch((e) => console.error("[notif-kerja] email:", (e as Error).message));
      }
      if (p.wa && waSiap()) await kirimWa(p.wa, `Halo ${p.nama},\n\n${teks}${kaki}`).then(() => n++).catch((e) => console.error("[notif-kerja] WA:", (e as Error).message));
    }
    return n;
  } finally { jalan = false; }
}
